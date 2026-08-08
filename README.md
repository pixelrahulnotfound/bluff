# Bluff (Cheat) - Real-time Multiplayer Card Game

A production-grade, server-authoritative real-time multiplayer card game built with **Spring Boot (Java)** and **React (TypeScript + Vite)**.

## 🏗️ Project Architecture

* **Server-Authoritative Game Engine**: The backend validates all actions (players can only play cards they actually possess in their hand, turns are strictly enforced).
* **Low-Latency Transport**: Bidirectional messaging using **STOMP WebSockets**.
* **Modern Interface**: Custom skribbl.io-inspired design with a retro ASCII art banner loading screen, list of players on the side, live action feeds, and hover animations for card hands.

---

## 🚀 How to Run the Project

### 1. Start the Backend Server (Spring Boot)
Open a terminal in the project root directory and run:
```bash
mvn -f server/pom.xml spring-boot:run
```
The server will start and listen on port `8080`.
* REST API: `http://localhost:8080/api/rooms`
* WebSocket connection: `ws://localhost:8080/ws-bluff`

### 2. Start the Frontend Client (React)
Open a new terminal window, navigate to the `web` directory, and start the Vite dev server:
```bash
cd web
npm run dev
```
Open your browser and navigate to `http://localhost:5173`.

---

## 🎮 How to Play Bluff (Cheat)

1. **Onboard**: Enter a nickname on the landing page (which displays a custom ASCII art banner).
2. **Setup**:
   * Click **Create New Room** to generate a unique 4-character room code (e.g. `XWTZ`).
   * Share the generated link or room code with friends.
   * Other players can open the link or enter the code to join your lobby.
3. **Gameplay**:
   * When at least 2 players have joined, the host clicks **Start Match**. All 52 cards are distributed.
   * On your turn, you must select **1-4 cards** from your hand and play them, claiming they match the required card rank (shown at the top of the screen). 
   * **The Catch**: You can play *any* card you want, even if it doesn't match the rank! (This is the **Bluff**).
   * After you play, any other player can click **🚨 CALL BLUFF!** before the next turn begins.
     * If they challenge you and you were **lying**, you must take the *entire* discard pile into your hand.
     * If you were **telling the truth**, the challenger takes the *entire* discard pile.
   * If no one calls your bluff, the turn moves to the next player, and the target rank increments (Aces ➔ Twos ➔ Threes ➔ ... ➔ Kings ➔ Aces).
4. **Winning**: The first player to successfully get rid of all their cards wins the game!
