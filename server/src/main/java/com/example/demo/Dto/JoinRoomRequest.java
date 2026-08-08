package com.example.demo.Dto;

public class JoinRoomRequest {
    private String nickname;

    public JoinRoomRequest() {}

    public JoinRoomRequest(String nickname) {
        this.nickname = nickname;
    }

    public String getNickname() {
        return nickname;
    }

    public void setNickname(String nickname) {
        this.nickname = nickname;
    }
}
