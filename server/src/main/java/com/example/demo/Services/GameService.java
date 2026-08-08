package com.example.demo.Services;

import com.example.demo.GameSession;
import com.example.demo.Player;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;
import java.util.Random;

@Service
public class GameService {

private final Map<String, GameSession> activeRooms= new HashMap<>();
private final Random random = new Random();
//to create a random 4-digit code
    public String createRoom(){
        String roomId;
        do{
            roomId = generateRandomRoomId();

        } while(activeRooms.containsKey(roomId));
        GameSession newSession = new GameSession(roomId);
        activeRooms.put(roomId, newSession);
        return roomId;

    }

    public Player joinRoom(String roomId, String nickname){
GameSession session = activeRooms.get(roomId.toUpperCase());

if(session==null){
    throw new IllegalArgumentException("Room not found: "+roomId);


}
boolean nameExists = session.getPlayers().stream().anyMatch(p -> p.getUsername().equalsIgnoreCase(nickname));

if(nameExists){
    throw new IllegalArgumentException("Player already exists: "+nickname);

}
    Player player = new Player(nickname);
session.addPlayer(player);
return player;
    }


    public GameSession getRoom(String roomId){
        return activeRooms.get(roomId.toUpperCase());
    }


    public void leaveRoom(String roomId, String nickname){
        GameSession session = activeRooms.get(roomId.toUpperCase());
        if(session==null){
//            throw new IllegalArgumentException("Room not found: "+roomId);
        return ; }
        Player targetPlayer =  session.getPlayers().stream().filter(p -> p.getUsername().equalsIgnoreCase(nickname)).findFirst().orElse(null);
        if(targetPlayer!=null){
            session.removePlayer(targetPlayer);
        }
        if(session.getPlayers().size()==0){
            activeRooms.remove(roomId.toUpperCase());
        }


    }


    private String generateRandomRoomId(){
        StringBuilder sb = new StringBuilder(4);
        for(int i = 0; i < 4; i++){
            char ch = (char)('A'+random.nextInt(26));
            sb.append(ch);
        }
        return sb.toString();

    }

}
