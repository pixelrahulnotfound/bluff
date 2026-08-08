package com.example.demo;

import java.sql.Array;
import java.util.ArrayList;
import java.util.List;

public class Player {
    private final String username;
    private final List<Card> hand;
    private boolean isReady;
    public Player(String username){
        this.username = username;
        this.hand = new ArrayList<>();

    this.isReady = false; }
    public String getUsername() {
        return username;
    }
    public List<Card> getHand() {
        return new  ArrayList<>(hand);
    }
    public int getCardCount(){
        return hand.size();
    }
    public boolean isReady() {
        return isReady;
    }
    public void setReady(boolean ready) {
        this.isReady = ready;
    }
    public void addCard(Card card){
        this.hand.add(card);
    }
    public void addCards(List<Card> newcards){
        this.hand.addAll(newcards);
    }
    public boolean hasCards(List<Card> cardstocheck){
        List<Card> tempHand = new ArrayList<>(this.hand);
        for(Card card: cardstocheck){
            if(!tempHand.remove(card)){
                return false;

            }

        }
        return true;
    }

    public boolean removeCards(List<Card> cardstoremove){
        if(!hasCards(cardstoremove)){
            return false;
        }
        for(Card card: cardstoremove){
            hand.remove(card);
        }
        return true;
    }
    public void clearHand(){
        this.hand.clear();
    }

}
