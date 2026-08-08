package com.example.demo.Controller;

import com.example.demo.Dto.JoinRoomRequest;
import com.example.demo.Dto.RoomResponse;
import com.example.demo.Dto.GameStateResponse;
import com.example.demo.GameSession;
import com.example.demo.Services.GameService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rooms")
@CrossOrigin(origins = "*") // Prevent CORS issues during local React frontend development
public class GameRestController {

    private final GameService gameService;
    private final SimpMessagingTemplate messagingTemplate;

    @Autowired
    public GameRestController(GameService gameService, SimpMessagingTemplate messagingTemplate) {
        this.gameService = gameService;
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * Endpoint to create a new game room lobby.
     * POST /api/rooms
     */
    @PostMapping
    public ResponseEntity<RoomResponse> createRoom() {
        String roomId = gameService.createRoom();
        return ResponseEntity.ok(new RoomResponse(roomId));
    }

    /**
     * Endpoint to join a room by room code and nickname.
     * POST /api/rooms/{roomId}/join
     */
    @PostMapping("/{roomId}/join")
    public ResponseEntity<?> joinRoom(@PathVariable String roomId, @RequestBody JoinRoomRequest request) {
        try {
            gameService.joinRoom(roomId, request.getNickname());
            
            // Broadcast the new lobby state so that other players see the new joiner instantly
            GameSession session = gameService.getRoom(roomId);
            if (session != null) {
                messagingTemplate.convertAndSend("/topic/room." + roomId, new GameStateResponse(session));
            }
            
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}
