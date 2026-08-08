export interface Card {
  suit: 'CLUBS' | 'DIAMONDS' | 'HEARTS' | 'SPADES';
  rank: 'ACE' | 'TWO' | 'THREE' | 'FOUR' | 'FIVE' | 'SIX' | 'SEVEN' | 'EIGHT' | 'NINE' | 'TEN' | 'JACK' | 'QUEEN' | 'KING';
}

export interface PlayerSummary {
  username: string;
  cardCount: number;
  ready: boolean;
}

export interface LastPlaySummary {
  playerName: string;
  cardCount: number;
  declaredRank: string;
}

export interface GameState {
  roomId: string;
  status: 'LOBBY' | 'PLAYING' | 'GAME_OVER';
  players: PlayerSummary[];
  currentPlayer: string | null;
  currentDeclaredRank: string | null;
  discardPileSize: number;
  lastPlay: LastPlaySummary | null;
  winner: string | null;
}