package com.example.demo;

import java.util.Objects;

public record Card(Suit suit, Rank rank) {
    public enum Suit {
        CLUBS, DIAMONDS, HEARTS, SPADES;
    }
    public enum Rank {
        ACE(1), TWO(2), THREE(3), FOUR(4), FIVE(5), SIX(6),
        SEVEN(7), EIGHT(8), NINE(9), TEN(10), JACK(11), QUEEN(12), KING(13);
            private final int value;
            Rank(int value){
                this.value = value;
            }
            public int getValue(){ return value; }

    }
public Card{
        Objects.requireNonNull(suit);        Objects.requireNonNull(rank);


}
@Override
    public String toString(){
        return rank+"_OF_" +suit;
}

public static Card fromString(String str){
        Objects.requireNonNull(str,"str cannot be null");
        String[] parts = str.split("_OF_");
        if(parts.length != 2){
            throw new IllegalArgumentException(str+" is not a valid string");
        }
        Rank rank = Rank.valueOf(parts[0]);
        Suit suit = Suit.valueOf(parts[1]);
        return new Card(suit, rank);
}


}
