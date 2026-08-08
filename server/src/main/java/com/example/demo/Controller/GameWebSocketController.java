package com.example.demo.Controller;

import com.example.demo.Card;
import com.example.demo.Dto.GameActionMessage;
import com.example.demo.Dto.GameStateResponse;
import com.example.demo.Dto.PlayerHandResponse;
import com.example.demo.GameSession;
import com.example.demo.Player;
import com.example.demo.Services.GameService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.util.List;
import java.util.stream.Collectors;

@Controller
public class GameWebSocketController {

    private final GameService gameService;
    private final SimpMessagingTemplate messagingTemplate;

    @Autowired
    public GameWebSocketController(GameService gameService, SimpMessagingTemplate messagingTemplate) {
        this.gameService = gameService;
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * Entry point for all in-game actions sent via WebSocket.
     * Destination: /app/room.{roomId}.action
     */
    @MessageMapping("/room.{roomId}.action")
    public void handleGameAction(@DestinationVariable String roomId, GameActionMessage message) {
        GameSession session = gameService.getRoom(roomId);
        if (session == null) {
            sendError(roomId, message.getPlayerName(), "Room not found: " + roomId);
            return;
        }

        // Find the player executing the action
        Player player = session.getPlayers().stream()
                .filter(p -> p.getUsername().equalsIgnoreCase(message.getPlayerName()))
                .findFirst()
                .orElse(null);

        if (player == null && 
            message.getAction() != GameActionMessage.ActionType.START && 
            message.getAction() != GameActionMessage.ActionType.REFRESH) {
            sendError(roomId, message.getPlayerName(), "Player not registered in this room");
            return;
        }

        try {
            switch (message.getAction()) {
                case START:
                    session.startGame();
                    break;
                case PLAY:
                    if (message.getCardsPlayed() == null || message.getCardsPlayed().isEmpty()) {
                        throw new IllegalArgumentException("No cards selected to play");
                    }
                    List<Card> cards = message.getCardsPlayed().stream()
                            .map(Card::fromString)
                            .collect(Collectors.toList());
                    session.playCards(player, cards);
                    break;
                case PASS:
                    session.passTurn(player);
                    break;
                case CALL_BLUFF:
                    session.callBluff(player);
                    break;
                case REFRESH:
                    // Trigger broadcast of current state without changes
                    break;
                default:
                    throw new IllegalArgumentException("Unknown game action");
            }

            // Action executed successfully -> Broadcast updated states
            broadcastGameState(roomId, session);

        } catch (Exception e) {
            // Send error only to the player who made the invalid move
            sendError(roomId, message.getPlayerName(), e.getMessage());
        }
    }

    /**
     * Broadcasts public state to all subscribers of the room, and private hands to individual players.
     */
    private void broadcastGameState(String roomId, GameSession session) {
        // Send public game state (cards hidden) to everyone in the room
        messagingTemplate.convertAndSend("/topic/room." + roomId, new GameStateResponse(session));

        // Send private card list to each individual player
        for (Player p : session.getPlayers()) {
            messagingTemplate.convertAndSend(
                    "/topic/room." + roomId + ".hand." + p.getUsername(),
                    new PlayerHandResponse(p.getHand())
            );
        }
    }

    /**
     * Helper to send private errors to a specific player in the room.
     */
    private void sendError(String roomId, String playerName, String errorMessage) {
        if (playerName != null) {
            messagingTemplate.convertAndSend(
                    "/topic/room." + roomId + ".errors." + playerName,
                    errorMessage
            );
        }
    }
}
