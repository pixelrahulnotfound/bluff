package com.example.demo.Dto;

import com.example.demo.GameSession;
import com.example.demo.Player;
import java.util.List;
import java.util.stream.Collectors;

public class GameStateResponse {
    
    public static class PlayerSummary {
        private final String username;
        private final int cardCount;
        private final boolean isReady;

        public PlayerSummary(Player player) {
            this.username = player.getUsername();
            this.cardCount = player.getCardCount();
            this.isReady = player.isReady();
        }

        public String getUsername() { return username; }
        public int getCardCount() { return cardCount; }
        public boolean isReady() { return isReady; }
    }

    public static class LastPlaySummary {
        private final String playerName;
        private final int cardCount;
        private final String declaredRank;

        public LastPlaySummary(GameSession.LastPlay lastPlay) {
            this.playerName = lastPlay.getPlayer().getUsername();
            this.cardCount = lastPlay.getActualCards().size();
            this.declaredRank = lastPlay.getDeclaredRank().name();
        }

        public String getPlayerName() { return playerName; }
        public int getCardCount() { return cardCount; }
        public String getDeclaredRank() { return declaredRank; }
    }

    private final String roomId;
    private final String status;
    private final List<PlayerSummary> players;
    private final String currentPlayer;
    private final String currentDeclaredRank;
    private final int discardPileSize;
    private final LastPlaySummary lastPlay;
    private final String winner;

    public GameStateResponse(GameSession session) {
        this.roomId = session.getRoomId();
        this.status = session.getStatus().name();
        this.players = session.getPlayers().stream()
                .map(PlayerSummary::new)
                .collect(Collectors.toList());
        
        Player current = session.getCurrentPlayer();
        this.currentPlayer = current != null ? current.getUsername() : null;
        this.currentDeclaredRank = session.getCurrentDeclaredRank() != null ? session.getCurrentDeclaredRank().name() : null;
        this.discardPileSize = session.getDiscardPile().size();
        
        this.lastPlay = session.getLastPlay() != null ? new LastPlaySummary(session.getLastPlay()) : null;
        
        Player win = session.getWinner();
        this.winner = win != null ? win.getUsername() : null;
    }

    public String getRoomId() { return roomId; }
    public String getStatus() { return status; }
    public List<PlayerSummary> getPlayers() { return players; }
    public String getCurrentPlayer() { return currentPlayer; }
    public String getCurrentDeclaredRank() { return currentDeclaredRank; }
    public int getDiscardPileSize() { return discardPileSize; }
    public LastPlaySummary getLastPlay() { return lastPlay; }
    public String getWinner() { return winner; }
}
