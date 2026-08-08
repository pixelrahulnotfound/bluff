package com.example.demo.Dto;

public class RoomResponse {
    private String roomId;

    public RoomResponse(String roomId) {
        this.roomId = roomId;
    }

    public String getRoomId() {
        return roomId;
    }

    public void setRoomId(String roomId) {
        this.roomId = roomId;
    }
}
