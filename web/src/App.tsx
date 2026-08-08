import { useEffect, useState, useRef } from 'react';
import { Client } from '@stomp/stompjs';
import type { Card, GameState } from './model';
import { Copy, Play, ArrowRight, ShieldAlert, Award } from 'lucide-react';
import { SpinnerInfinity } from 'spinners-react';

const API_BASE = 'http://localhost:8080/api/rooms';
const WS_BROKER = 'ws://localhost:8080/ws-bluff';

// Helper to translate suits to HTML symbols
const SUIT_SYMBOLS = {
  CLUBS: '♣',
  DIAMONDS: '♦',
  HEARTS: '♥',
  SPADES: '♠'
};

const SUIT_COLORS = {
  CLUBS: 'text-gray-900 dark:text-gray-100',
  SPADES: 'text-gray-900 dark:text-gray-100',
  DIAMONDS: 'text-red-500',
  HEARTS: 'text-red-500'
};

const RANK_DISPLAY = {
  ACE: 'A', TWO: '2', THREE: '3', FOUR: '4', FIVE: '5', SIX: '6',
  SEVEN: '7', EIGHT: '8', NINE: '9', TEN: '10', JACK: 'J', QUEEN: 'Q', KING: 'K'
};

export default function App() {
  // Navigation & Lobby states
  const [nickname, setNickname] = useState(() => sessionStorage.getItem('nickname') || '');
  const [roomId, setRoomId] = useState('');
  const [view, setView] = useState<'landing' | 'connecting' | 'lobby' | 'game'>('landing');
  const [error, setError] = useState<string | null>(null);

  // Live game states
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [myHand, setMyHand] = useState<Card[]>([]);
  const [selectedCards, setSelectedCards] = useState<Card[]>([]);
  const [gameLogs, setGameLogs] = useState<string[]>([]);

  // Refs & WebSockets
  const stompClientRef = useRef<Client | null>(null);
  const prevGameStateRef = useRef<GameState | null>(null);

  // Read room code from URL query parameter (?room=ABCD) if present on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setRoomId(roomParam.toUpperCase());
    }
  }, []);

  // Sync game logs dynamically on state transitions
  useEffect(() => {
    if (!gameState) return;

    const prev = prevGameStateRef.current;
    const logs: string[] = [];

    // 1. Detect game start
    if (prev?.status === 'LOBBY' && gameState.status === 'PLAYING') {
      logs.push('🎮 The game has started! 52 cards dealt.');
    }

    // 2. Detect a play action
    if (gameState.lastPlay && JSON.stringify(prev?.lastPlay) !== JSON.stringify(gameState.lastPlay)) {
      logs.push(
        `🃏 ${gameState.lastPlay.playerName} played ${gameState.lastPlay.cardCount} card(s) claiming they are ${gameState.lastPlay.declaredRank}s.`
      );
    }

    // 3. Detect bluff challenge/resolution
    if (prev && prev.discardPileSize > 0 && gameState.discardPileSize === 0 && gameState.status === 'PLAYING') {
      logs.push('🔍 A Bluff challenge occurred! Discard pile cleared.');
      
      // Determine who picked up the pile by checking hand changes
      const prevPlayers = prev.players;
      const curPlayers = gameState.players;
      let targetPlayer = '';
      let cardsPickedCount = prev.discardPileSize;

      curPlayers.forEach(p => {
        const prevP = prevPlayers.find(pp => pp.username === p.username);
        if (prevP && p.cardCount > prevP.cardCount) {
          targetPlayer = p.username;
          cardsPickedCount = p.cardCount - prevP.cardCount;
        }
      });

      if (targetPlayer) {
        logs.push(`⚠️ ${targetPlayer} picked up ${cardsPickedCount} cards!`);
      }
    }

    // 4. Detect winner
    if (gameState.winner && prev?.winner !== gameState.winner) {
      logs.push(`🏆 GAME OVER! ${gameState.winner} has won the match by playing all their cards!`);
    }

    if (logs.length > 0) {
      setGameLogs(prevLogs => [...prevLogs, ...logs]);
    }

    prevGameStateRef.current = gameState;
  }, [gameState]);

  // Handle errors
  const triggerError = (msg: string) => {
    setError(msg);
    setTimeout(() => setError(null), 4000);
  };

  // REST: Create Room
  const handleCreateRoom = async () => {
    if (!nickname.trim()) {
      triggerError('Please enter a nickname first!');
      return;
    }
    setView('connecting');
    try {
      const res = await fetch(API_BASE, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to create room');
      const data = await res.json();
      const code = data.roomId;
      setRoomId(code);
      await handleJoinRoom(code);
    } catch (e: any) {
      setView('landing');
      triggerError(e.message);
    }
  };

  // REST + WS: Join Room
  const handleJoinRoom = async (codeToJoin: string = roomId) => {
    const targetRoomCode = codeToJoin.trim().toUpperCase();
    if (!nickname.trim()) {
      triggerError('Please enter a nickname first!');
      return;
    }
    if (!targetRoomCode) {
      triggerError('Please enter a 4-letter room code!');
      return;
    }

    setView('connecting');
    try {
      // 1. Join via REST API
      const res = await fetch(`${API_BASE}/${targetRoomCode}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname })
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || 'Failed to join room');
      }

      sessionStorage.setItem('nickname', nickname);
      setRoomId(targetRoomCode);

      // 2. Initialize WebSocket Connection
      connectWebSocket(targetRoomCode);

    } catch (e: any) {
      setView('landing');
      triggerError(e.message);
    }
  };

  const connectWebSocket = (roomCode: string) => {
    const client = new Client({
      brokerURL: WS_BROKER,
      reconnectDelay: 3000,
      onConnect: () => {
        // Subscribe to public game state updates
        client.subscribe(`/topic/room.${roomCode}`, (msg) => {
          const state: GameState = JSON.parse(msg.body);
          setGameState(state);
          setView(state.status === 'LOBBY' ? 'lobby' : 'game');
        });

        // Subscribe to private hand updates
        client.subscribe(`/topic/room.${roomCode}.hand.${nickname}`, (msg) => {
          const handData = JSON.parse(msg.body);
          setMyHand(handData.hand);
        });

        // Subscribe to private errors
        client.subscribe(`/topic/room.${roomCode}.errors.${nickname}`, (msg) => {
          triggerError(msg.body);
        });

        // Request initial state broadcast from the server
        client.publish({
          destination: `/app/room.${roomCode}.action`,
          body: JSON.stringify({
            action: 'REFRESH',
            playerName: nickname
          })
        });
      },
      onStompError: (frame) => {
        triggerError('Socket error: ' + frame.headers['message']);
        setView('landing');
      },
      onWebSocketClose: () => {
        console.log('Socket closed');
      }
    });

    client.activate();
    stompClientRef.current = client;
  };

  // WS: Send Actions
  const sendGameAction = (action: 'START' | 'PLAY' | 'PASS' | 'CALL_BLUFF', cards: Card[] = []) => {
    if (!stompClientRef.current || !stompClientRef.current.connected) {
      triggerError('Connection lost. Please refresh.');
      return;
    }

    const cardsPlayedStrings = cards.map(c => `${c.rank}_OF_${c.suit}`);
    const payload = {
      action,
      playerName: nickname,
      cardsPlayed: cardsPlayedStrings
    };

    stompClientRef.current.publish({
      destination: `/app/room.${roomId}.action`,
      body: JSON.stringify(payload)
    });
  };

  const handleStartGame = () => {
    sendGameAction('START');
  };

  const handlePlayCards = () => {
    if (selectedCards.length === 0) {
      triggerError('Select 1-4 cards to play!');
      return;
    }
    if (selectedCards.length > 4) {
      triggerError('You can play at most 4 cards!');
      return;
    }
    sendGameAction('PLAY', selectedCards);
    setSelectedCards([]);
  };

  const handlePass = () => {
    sendGameAction('PASS');
  };

  const handleCallBluff = () => {
    sendGameAction('CALL_BLUFF');
  };

  const toggleSelectCard = (card: Card) => {
    const isSelected = selectedCards.some(c => c.suit === card.suit && c.rank === card.rank);
    if (isSelected) {
      setSelectedCards(prev => prev.filter(c => !(c.suit === card.suit && c.rank === card.rank)));
    } else {
      if (selectedCards.length >= 4) {
        triggerError('You can select a maximum of 4 cards.');
        return;
      }
      setSelectedCards(prev => [...prev, card]);
    }
  };

  const copyInviteLink = () => {
    const link = `${window.location.origin}${window.location.pathname}?room=${roomId}`;
    navigator.clipboard.writeText(link);
    alert('Invite link copied to clipboard!');
  };

  const exitRoom = () => {
    if (stompClientRef.current) {
      stompClientRef.current.deactivate();
    }
    setView('landing');
    setGameState(null);
    setMyHand([]);
    setGameLogs([]);
  };

  // --- RENDERS ---

  if (view === 'connecting') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80svh] bg-amber-50 dark:bg-zinc-950 p-6 rounded-2xl shadow-xl border-4 border-black">
        <SpinnerInfinity size={100} thickness={150} speed={100} color="#fbbf24" secondaryColor="#18181b" />
        <h2 className="mt-8 font-black text-2xl animate-pulse tracking-wide text-zinc-900 dark:text-zinc-100">
          CONNECTING TO GAME SERVER...
        </h2>
      </div>
    );
  }

  if (view === 'landing') {
    return (
      <div className="flex flex-col items-center justify-center p-6 bg-amber-50 dark:bg-zinc-900 rounded-3xl border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] text-left max-w-xl mx-auto my-10">
        
        {/* Retro ASCII Art banner for "BLUFF" */}
        <pre className="font-mono text-[9px] sm:text-[11px] leading-tight text-amber-500 dark:text-amber-400 font-bold bg-zinc-900 p-4 rounded-xl border-2 border-black w-full text-center overflow-x-auto shadow-inner">
{` ____  _     _     _____ _____ 
|  _ \\| |   | |   |  ___|  ___|
| |_) | |   | |   | |_  | |_   
|  _ <| |___| |___|  _| |  _|  
|_| \\_\\_____|_____|_|   |_|    `}
        </pre>

        <h2 className="mt-6 text-3xl font-black uppercase text-center tracking-tight text-zinc-950 dark:text-amber-300 w-full">
          Liar's Card Game
        </h2>
        <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400 text-center mb-6 w-full">
          A server-authoritative multiplayer deception game.
        </p>

        {error && (
          <div className="flex items-center gap-2 bg-red-100 border-2 border-red-500 text-red-700 px-4 py-2 rounded-xl mb-4 w-full text-sm font-bold">
            <ShieldAlert size={18} />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col gap-4 w-full">
          <div>
            <label className="block text-sm font-extrabold uppercase mb-1 tracking-wide text-zinc-800 dark:text-zinc-200">
              Your Nickname:
            </label>
            <input
              type="text"
              placeholder="e.g. Deceiver99"
              value={nickname}
              onChange={(e) => setNickname(e.target.value.substring(0, 15))}
              className="w-full bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white border-3 border-black rounded-xl p-3 font-bold focus:outline-none focus:ring-4 focus:ring-amber-300 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"
            />
          </div>

          <div className="h-[2px] bg-black my-2" />

          {/* Create section */}
          <button
            onClick={handleCreateRoom}
            className="w-full bg-emerald-400 dark:bg-emerald-500 text-black border-3 border-black p-4 rounded-xl font-black uppercase tracking-wider text-lg hover:bg-emerald-300 active:translate-y-1 active:shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] transition-all cursor-pointer shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center gap-2"
          >
            <Play size={20} fill="currentColor" /> Create New Room
          </button>

          <div className="text-center font-black uppercase text-sm text-zinc-400 dark:text-zinc-600">
            - OR JOIN AN EXISTING LOBBY -
          </div>

          {/* Join section */}
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="ROOM CODE"
              maxLength={4}
              value={roomId}
              onChange={(e) => setRoomId(e.target.value.toUpperCase())}
              className="w-2/5 bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white border-3 border-black rounded-xl p-3 font-black text-center text-xl tracking-widest focus:outline-none focus:ring-4 focus:ring-amber-300 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"
            />
            <button
              onClick={() => handleJoinRoom()}
              className="w-3/5 bg-amber-400 dark:bg-amber-500 text-black border-3 border-black p-3 rounded-xl font-black uppercase tracking-wider text-base hover:bg-amber-300 active:translate-y-1 active:shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] transition-all cursor-pointer shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center gap-2"
            >
              Join Lobby <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- LOBBY VIEW ---
  if (view === 'lobby' && gameState) {
    const isHost = gameState.players[0]?.username === nickname;

    return (
      <div className="flex flex-col p-6 bg-amber-50 dark:bg-zinc-900 rounded-3xl border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] max-w-xl mx-auto my-10 text-left">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-black uppercase text-zinc-950 dark:text-amber-300">
            🏰 Lobby: <span className="font-extrabold text-amber-500 tracking-wider">{roomId}</span>
          </h2>
          <button
            onClick={copyInviteLink}
            className="flex items-center gap-1.5 bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 border-2 border-black px-3 py-1.5 rounded-lg text-xs font-black uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer text-zinc-900 dark:text-zinc-100"
          >
            <Copy size={14} /> Invite Link
          </button>
        </div>

        {error && (
          <div className="bg-red-100 border-2 border-red-500 text-red-700 px-4 py-2 rounded-xl mb-4 text-sm font-bold flex items-center gap-2">
            <ShieldAlert size={18} /> {error}
          </div>
        )}

        <div className="bg-white dark:bg-zinc-800 border-3 border-black rounded-2xl p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] mb-6">
          <h3 className="text-sm font-black uppercase mb-3 tracking-wide text-zinc-400 dark:text-zinc-500">
            Players Connected ({gameState.players.length})
          </h3>
          <div className="flex flex-col gap-2">
            {gameState.players.map((p, idx) => (
              <div
                key={p.username}
                className="flex items-center justify-between border-2 border-black p-3 rounded-xl font-bold bg-amber-100 dark:bg-zinc-700 text-zinc-950 dark:text-zinc-100"
              >
                <div className="flex items-center gap-2">
                  <span className="text-zinc-400 dark:text-zinc-500">#{idx + 1}</span>
                  <span>{p.username}</span>
                  {p.username === nickname && (
                    <span className="text-[10px] bg-amber-400 border border-black text-black px-1.5 py-0.5 rounded font-black">
                      YOU
                    </span>
                  )}
                  {idx === 0 && (
                    <span className="text-[10px] bg-red-400 border border-black text-black px-1.5 py-0.5 rounded font-black">
                      HOST
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs bg-emerald-400 text-black border border-black px-2 py-0.5 rounded font-bold">
                    READY
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={exitRoom}
            className="w-1/3 bg-zinc-400 hover:bg-zinc-300 text-black border-3 border-black p-3.5 rounded-xl font-black uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-y-0.5 active:shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] cursor-pointer"
          >
            Leave
          </button>
          
          {isHost ? (
            <button
              onClick={handleStartGame}
              disabled={gameState.players.length < 2}
              className={`w-2/3 border-3 border-black p-3.5 rounded-xl font-black uppercase text-lg shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-y-0.5 active:shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] cursor-pointer transition-colors ${
                gameState.players.length >= 2
                  ? 'bg-emerald-400 hover:bg-emerald-300 text-black'
                  : 'bg-zinc-300 text-zinc-500 border-zinc-400 cursor-not-allowed shadow-none'
              }`}
            >
              Start Match 🎮
            </button>
          ) : (
            <div className="w-2/3 bg-zinc-200 dark:bg-zinc-800 border-3 border-black p-3.5 rounded-xl text-center font-bold text-zinc-500 flex items-center justify-center text-sm">
              Waiting for host to start...
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- ACTIVE GAME VIEW ---
  if (view === 'game' && gameState) {
    const isMyTurn = gameState.currentPlayer === nickname;
    const canPass = gameState.discardPileSize > 0;
    const canCallBluff = gameState.lastPlay !== null;

    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 max-w-6xl mx-auto my-4 text-left">
        
        {/* Left Panel: Players (Skribbl style) */}
        <div className="md:col-span-1 flex flex-col gap-2 bg-white dark:bg-zinc-900 border-4 border-black p-4 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <h3 className="font-black uppercase text-sm tracking-wide text-zinc-400 border-b-2 border-zinc-100 pb-2 mb-2">
            Players
          </h3>
          <div className="flex flex-col gap-2">
            {gameState.players.map((p) => {
              const active = gameState.currentPlayer === p.username;
              return (
                <div
                  key={p.username}
                  className={`flex items-center justify-between border-2 border-black p-3 rounded-xl font-bold bg-amber-50 dark:bg-zinc-800 transition-all ${
                    active ? 'ring-4 ring-amber-400 border-amber-500 scale-[1.02]' : ''
                  }`}
                >
                  <div className="flex flex-col">
                    <span className="text-sm flex items-center gap-1 text-zinc-950 dark:text-zinc-100">
                      {p.username}
                      {p.username === nickname && (
                        <span className="text-[8px] bg-amber-400 text-black border border-black px-1 rounded font-black uppercase">
                          YOU
                        </span>
                      )}
                    </span>
                    <span className="text-xs text-zinc-500 font-semibold">{p.cardCount} cards</span>
                  </div>
                  {active && (
                    <span className="text-xs bg-amber-400 text-black border border-black px-2 py-0.5 rounded font-black animate-pulse">
                      PLAYING
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <button
            onClick={exitRoom}
            className="mt-auto w-full bg-red-400 hover:bg-red-300 text-black border-2 border-black py-2 rounded-xl font-black uppercase tracking-wider text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer"
          >
            Forfeit / Exit
          </button>
        </div>

        {/* Center: Main Gameboard */}
        <div className="md:col-span-2 flex flex-col bg-amber-50 dark:bg-zinc-950 border-4 border-black rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
          
          {/* Header game info */}
          <div className="bg-amber-400 dark:bg-amber-500 text-black border-b-4 border-black p-4 flex justify-between items-center">
            <div>
              <span className="text-xs font-black uppercase tracking-widest text-zinc-800">
                REQUIRED CLAIM RANK
              </span>
              <h2 className="text-3xl font-black uppercase">
                {gameState.currentDeclaredRank}S
              </h2>
            </div>
            <div className="text-right">
              <span className="text-xs font-black uppercase tracking-widest text-zinc-800">
                DISCARD PILE
              </span>
              <h2 className="text-2xl font-black">
                {gameState.discardPileSize} Cards
              </h2>
            </div>
          </div>

          {/* Action alerts / banner */}
          {error && (
            <div className="bg-red-100 border-b-2 border-red-500 text-red-700 px-4 py-2 font-bold flex items-center gap-2 text-sm">
              <ShieldAlert size={16} /> {error}
            </div>
          )}

          {/* Center Play Mat */}
          <div className="flex flex-col items-center justify-center p-8 flex-grow gap-6 relative">
            
            {/* The Discard Pile Graphic */}
            <div className="relative w-36 h-48 border-4 border-dashed border-zinc-400 dark:border-zinc-700 rounded-2xl flex items-center justify-center select-none bg-white dark:bg-zinc-900 shadow-inner">
              {gameState.discardPileSize > 0 ? (
                // Stacked Card backs decoration
                <>
                  <div className="absolute w-32 h-44 bg-zinc-800 border-2 border-black rounded-xl rotate-[4deg] shadow-lg flex items-center justify-center font-bold text-amber-500 select-none">
                    ♠️♦️
                  </div>
                  <div className="absolute w-32 h-44 bg-zinc-800 border-2 border-black rounded-xl rotate-[-2deg] shadow-lg flex items-center justify-center font-bold text-amber-500 select-none">
                    ♣️♥️
                  </div>
                  <div className="absolute w-32 h-44 bg-amber-500 border-3 border-black rounded-xl shadow-lg flex flex-col items-center justify-center select-none">
                    <span className="font-black text-black text-3xl">
                      {gameState.discardPileSize}
                    </span>
                    <span className="text-[10px] font-black text-black tracking-wider uppercase mt-1">
                      CARDS
                    </span>
                  </div>
                </>
              ) : (
                <div className="text-center p-4">
                  <span className="text-xs font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider block">
                    Pile is Empty
                  </span>
                  <span className="text-2xl mt-1 block">🫙</span>
                </div>
              )}
            </div>

            {/* Last Play Info banner */}
            {gameState.lastPlay && (
              <div className="bg-zinc-900 border-2 border-black text-zinc-100 rounded-xl px-4 py-2 text-xs font-bold text-center w-full max-w-sm shadow-md">
                📢 Last Play: <span className="text-amber-400">{gameState.lastPlay.playerName}</span> claimed{' '}
                <span className="text-amber-400">{gameState.lastPlay.cardCount} card(s)</span> are{' '}
                <span className="underline">{gameState.lastPlay.declaredRank}s</span>.
              </div>
            )}

            {/* Action Bar */}
            {gameState.status === 'PLAYING' && (
              <div className="flex flex-wrap gap-2 justify-center w-full mt-4">
                
                {/* CALL BLUFF */}
                <button
                  onClick={handleCallBluff}
                  disabled={!canCallBluff}
                  className={`px-6 py-3 border-3 border-black rounded-xl font-black uppercase text-xs tracking-wider transition-all shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] ${
                    canCallBluff
                      ? 'bg-red-500 hover:bg-red-400 text-white active:translate-y-0.5 active:shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] cursor-pointer'
                      : 'bg-zinc-300 text-zinc-500 border-zinc-400 shadow-none cursor-not-allowed'
                  }`}
                >
                  🚨 CALL BLUFF!
                </button>

                {/* PLAY CARDS */}
                <button
                  onClick={handlePlayCards}
                  disabled={!isMyTurn || selectedCards.length === 0}
                  className={`px-6 py-3 border-3 border-black rounded-xl font-black uppercase text-xs tracking-wider transition-all shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] ${
                    isMyTurn && selectedCards.length > 0
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-black active:translate-y-0.5 active:shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] cursor-pointer'
                      : 'bg-zinc-300 text-zinc-500 border-zinc-400 shadow-none cursor-not-allowed'
                  }`}
                >
                  📤 PLAY ({selectedCards.length})
                </button>

                {/* PASS */}
                <button
                  onClick={handlePass}
                  disabled={!isMyTurn || !canPass}
                  className={`px-6 py-3 border-3 border-black rounded-xl font-black uppercase text-xs tracking-wider transition-all shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] ${
                    isMyTurn && canPass
                      ? 'bg-amber-400 hover:bg-amber-300 text-black active:translate-y-0.5 active:shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] cursor-pointer'
                      : 'bg-zinc-300 text-zinc-500 border-zinc-400 shadow-none cursor-not-allowed'
                  }`}
                >
                  ⏭️ PASS
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Game Events Feed / Log (Skribbl style) */}
        <div className="md:col-span-1 flex flex-col bg-white dark:bg-zinc-900 border-4 border-black p-4 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] h-96 md:h-auto">
          <h3 className="font-black uppercase text-sm tracking-wide text-zinc-400 border-b-2 border-zinc-100 pb-2 mb-2">
            Game Feed
          </h3>
          <div className="flex-grow overflow-y-auto flex flex-col gap-2 text-xs font-bold leading-normal text-zinc-800 dark:text-zinc-200 pr-1 max-h-72 md:max-h-[380px]">
            {gameLogs.map((log, index) => (
              <div
                key={index}
                className={`p-2 rounded-lg border border-black/10 ${
                  log.includes('🏆')
                    ? 'bg-amber-200 dark:bg-amber-900 dark:text-amber-100 font-extrabold'
                    : log.includes('🚨') || log.includes('⚠️')
                    ? 'bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300'
                    : log.includes('🎮')
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                    : 'bg-zinc-100 dark:bg-zinc-800'
                }`}
              >
                {log}
              </div>
            ))}
            {gameLogs.length === 0 && (
              <div className="text-center py-6 text-zinc-400 dark:text-zinc-600">
                Log is empty. Game actions will be reported here.
              </div>
            )}
          </div>
        </div>

        {/* Bottom Panel: Player Hand (Span entire 4 columns) */}
        <div className="md:col-span-4 bg-zinc-900 border-4 border-black p-6 rounded-3xl mt-4 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex justify-between items-center mb-4 border-b border-zinc-700 pb-2">
            <h3 className="font-black text-white uppercase text-sm tracking-widest flex items-center gap-2">
              🫲 Your Hand ({myHand.length} cards)
            </h3>
            {isMyTurn && (
              <span className="text-xs bg-amber-400 text-black border border-black px-2.5 py-1 rounded font-black uppercase tracking-wide animate-pulse">
                👉 IT IS YOUR TURN!
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-3 overflow-x-auto pb-2 min-h-36 items-center justify-start pr-2">
            {myHand.map((card, index) => {
              const isSelected = selectedCards.some(c => c.suit === card.suit && c.rank === card.rank);
              const symbol = SUIT_SYMBOLS[card.suit];
              const colorClass = SUIT_COLORS[card.suit];
              const dispRank = RANK_DISPLAY[card.rank];

              return (
                <div
                  key={`${card.rank}-${card.suit}-${index}`}
                  onClick={() => toggleSelectCard(card)}
                  className={`relative w-20 h-28 flex flex-col justify-between p-2.5 bg-white dark:bg-zinc-800 border-3 rounded-xl shadow-md cursor-pointer select-none transition-all duration-150 hover:-translate-y-2 active:scale-95 ${
                    isSelected
                      ? 'border-amber-400 ring-4 ring-amber-400 scale-[1.05]'
                      : 'border-black hover:border-amber-400'
                  }`}
                >
                  {/* Top Rank / Suit */}
                  <div className="flex flex-col items-start leading-none">
                    <span className="font-extrabold text-sm text-zinc-900 dark:text-zinc-100">
                      {dispRank}
                    </span>
                    <span className={`text-base leading-tight ${colorClass}`}>
                      {symbol}
                    </span>
                  </div>

                  {/* Center large icon */}
                  <div className={`text-2xl text-center self-center ${colorClass}`}>
                    {symbol}
                  </div>

                  {/* Bottom Rank / Suit (upside down) */}
                  <div className="flex flex-col items-end leading-none rotate-180">
                    <span className="font-extrabold text-sm text-zinc-900 dark:text-zinc-100">
                      {dispRank}
                    </span>
                    <span className={`text-base leading-tight ${colorClass}`}>
                      {symbol}
                    </span>
                  </div>
                </div>
              );
            })}
            
            {myHand.length === 0 && (
              <div className="text-zinc-500 font-bold text-center w-full py-6">
                You have no cards. Join or start the game!
              </div>
            )}
          </div>
        </div>

        {/* Win Screen Modal overlay */}
        {gameState.winner && (
          <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50 animate-fade-in">
            <div className="bg-amber-50 dark:bg-zinc-900 border-4 border-black p-8 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] text-center max-w-sm w-full">
              <Award className="mx-auto text-amber-500 animate-bounce" size={80} />
              <h2 className="text-3xl font-black uppercase text-zinc-950 dark:text-white mt-4">
                VICTORY!
              </h2>
              <p className="mt-2 text-zinc-600 dark:text-zinc-400 font-extrabold text-sm">
                🏆 <span className="text-amber-500 underline text-base">{gameState.winner}</span> has played all their cards and won the match!
              </p>
              <button
                onClick={exitRoom}
                className="mt-6 w-full bg-emerald-400 hover:bg-emerald-300 text-black border-3 border-black p-3.5 rounded-xl font-black uppercase tracking-wider text-base shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] cursor-pointer"
              >
                Back to Lobby
              </button>
            </div>
          </div>
        )}

      </div>
    );
  }

  return null;
}