package com.example.demo;

import java.util.ArrayList;
import java.util.List;

public class GameSession {
    public enum GameStatus {
        LOBBY, PLAYING, GAME_OVER
    }

    private final String roomId;
    private final List<Player> players;
    private final List<Card> discardPile; // Cards played face down in the center

    private GameStatus status;
    private int currentTurnIndex;
    private Card.Rank currentDeclaredRank;
    private LastPlay lastPlay;
    private Player winner;

    public GameSession(String roomId) {
        this.roomId = roomId;
        this.players = new ArrayList<>();
        this.discardPile = new ArrayList<>();
        this.status = GameStatus.LOBBY;
        this.currentTurnIndex = 0;
        this.currentDeclaredRank = Card.Rank.ACE; // Game starts at Aces
    }

    public static class LastPlay {
        private final Player player;
        private final List<Card> actualCards;
        private final Card.Rank declaredRank;

        public LastPlay(Player player, List<Card> actualCards, Card.Rank declaredRank) {
            this.player = player;
            this.actualCards = actualCards;
            this.declaredRank = declaredRank;
        }

        public Player getPlayer() { return player; }
        public List<Card> getActualCards() { return actualCards; }
        public Card.Rank getDeclaredRank() { return declaredRank; }
    }

    // --- Lobby Methods ---

    public synchronized void addPlayer(Player player) {
        if (status != GameStatus.LOBBY) {
            throw new IllegalStateException("Cannot join a game that has already started");
        }
        players.add(player);
    }

    public synchronized void removePlayer(Player player) {
        players.remove(player);
        if (currentTurnIndex >= players.size() && !players.isEmpty()) {
            currentTurnIndex = 0;
        }
    }

    // --- Game Actions ---

    /**
     * Deals all cards in a standard deck evenly among players.
     */
    public synchronized void startGame() {
        if (status != GameStatus.LOBBY) {
            throw new IllegalStateException("Game is already running");
        }
        if (players.size() < 2) {
            throw new IllegalStateException("Need at least 2 players to start");
        }

        // 1. Reset hands and deck
        for (Player p : players) {
            p.clearHand();
        }
        discardPile.clear();
        lastPlay = null;
        winner = null;

        // 2. Populate and shuffle deck
        Deck deck = new Deck();
        deck.shuffle();

        // 3. Deal cards evenly
        int playerIdx = 0;
        while (!deck.isEmpty()) {
            players.get(playerIdx).addCard(deck.draw());
            playerIdx = (playerIdx + 1) % players.size();
        }

        // 4. Initialize turns
        status = GameStatus.PLAYING;
        currentTurnIndex = 0;
        currentDeclaredRank = Card.Rank.ACE;
    }

    /**
     * Executes a player's card play action (making a claim).
     */
    public synchronized void playCards(Player player, List<Card> cardsToPlay) {
        if (status != GameStatus.PLAYING) {
            throw new IllegalStateException("Game is not active");
        }
        if (!getCurrentPlayer().equals(player)) {
            throw new IllegalStateException("It is not your turn");
        }
        if (cardsToPlay == null || cardsToPlay.isEmpty() || cardsToPlay.size() > 4) {
            throw new IllegalArgumentException("Must play between 1 and 4 cards");
        }

        // Server-authoritative validation: does the player actually have these cards?
        if (!player.removeCards(cardsToPlay)) {
            throw new IllegalArgumentException("Invalid cards: you do not possess these cards");
        }

        // Place cards face down onto discard pile
        discardPile.addAll(cardsToPlay);

        // Record this play so players can call Bluff
        lastPlay = new LastPlay(player, cardsToPlay, currentDeclaredRank);

        // Check if player won immediately (played their last cards)
        if (player.getCardCount() == 0) {
            endGame(player);
            return;
        }

        // Advance turn and target rank (ACE -> TWO -> THREE ... -> KING -> ACE)
        advanceTurn();
    }

    /**
     * Passes a turn without playing cards.
     */
    public synchronized void passTurn(Player player) {
        if (status != GameStatus.PLAYING) {
            throw new IllegalStateException("Game is not active");
        }
        if (!getCurrentPlayer().equals(player)) {
            throw new IllegalStateException("It is not your turn");
        }

        // In Bluff, you can only pass if there is at least one play on the table
        if (discardPile.isEmpty()) {
            throw new IllegalStateException("You cannot pass on the first turn of a round");
        }

        advanceTurn();
    }

    /**
     * Resolves a "Bluff!" accusation on the last played cards.
     */
    public synchronized boolean callBluff(Player accuser) {
        if (status != GameStatus.PLAYING) {
            throw new IllegalStateException("Game is not active");
        }
        if (lastPlay == null) {
            throw new IllegalStateException("No card has been played yet to challenge");
        }
        if (lastPlay.getPlayer().equals(accuser)) {
            throw new IllegalStateException("You cannot call bluff on yourself");
        }

        // Check if the player lied (were any cards not of the declared rank?)
        boolean lied = false;
        for (Card card : lastPlay.getActualCards()) {
            if (card.rank() != lastPlay.getDeclaredRank()) {
                lied = true;
                break;
            }
        }

        if (lied) {
            // Player lied! The player who played the cards takes the discard pile.
            lastPlay.getPlayer().addCards(new ArrayList<>(discardPile));
            // Turn sets to the liar to start the next round
            setTurnToPlayer(lastPlay.getPlayer());
        } else {
            // Player told the truth! The accuser takes the discard pile.
            accuser.addCards(new ArrayList<>(discardPile));
            // Turn sets to the player who was accused (they get to start the next round)
            setTurnToPlayer(lastPlay.getPlayer());
        }

        // Clear the table pile and reset the last play cache
        discardPile.clear();
        lastPlay = null;

        // Reset the target rank back to ACE for the start of a new round
        currentDeclaredRank = Card.Rank.ACE;

        return lied;
    }

    private void advanceTurn() {
        currentTurnIndex = (currentTurnIndex + 1) % players.size();
        // Advance target rank
        int nextRankVal = currentDeclaredRank.getValue() % 13 + 1;
        for (Card.Rank r : Card.Rank.values()) {
            if (r.getValue() == nextRankVal) {
                currentDeclaredRank = r;
                break;
            }
        }
    }

    private void setTurnToPlayer(Player target) {
        currentTurnIndex = players.indexOf(target);
    }

    private void endGame(Player winnerPlayer) {
        this.status = GameStatus.GAME_OVER;
        this.winner = winnerPlayer;
    }

    // --- Getters ---
    public String getRoomId() { return roomId; }
    public List<Player> getPlayers() { return players; }
    public List<Card> getDiscardPile() { return discardPile; }
    public GameStatus getStatus() { return status; }
    public Player getCurrentPlayer() {
        if (players.isEmpty()) return null;
        return players.get(currentTurnIndex);
    }
    public Card.Rank getCurrentDeclaredRank() { return currentDeclaredRank; }
    public LastPlay getLastPlay() { return lastPlay; }
    public Player getWinner() { return winner; }
}