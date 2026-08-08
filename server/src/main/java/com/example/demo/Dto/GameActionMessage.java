package com.example.demo.Dto;

import java.util.List;

public class GameActionMessage {
    public enum ActionType {
        START, PLAY, PASS, CALL_BLUFF, REFRESH
    }

    private ActionType action;
    private String playerName;
    private List<String> cardsPlayed; // List of card strings, e.g., "ACE_OF_HEARTS"

    // Default constructor for Jackson serialization
    public GameActionMessage() {}

    public GameActionMessage(ActionType action, String playerName, List<String> cardsPlayed) {
        this.action = action;
        this.playerName = playerName;
        this.cardsPlayed = cardsPlayed;
    }

    public ActionType getAction() {
        return action;
    }

    public void setAction(ActionType action) {
        this.action = action;
    }

    public String getPlayerName() {
        return playerName;
    }

    public void setPlayerName(String playerName) {
        this.playerName = playerName;
    }

    public List<String> getCardsPlayed() {
        return cardsPlayed;
    }

    public void setCardsPlayed(List<String> cardsPlayed) {
        this.cardsPlayed = cardsPlayed;
    }
}
