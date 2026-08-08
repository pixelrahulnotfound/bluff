package com.example.demo.Dto;

import com.example.demo.Card;
import java.util.List;

public class PlayerHandResponse {
    private List<Card> hand;

    public PlayerHandResponse(List<Card> hand) {
        this.hand = hand;
    }

    public List<Card> getHand() {
        return hand;
    }

    public void setHand(List<Card> hand) {
        this.hand = hand;
    }
}
