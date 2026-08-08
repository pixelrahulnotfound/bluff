# Production-Level Multiplayer Bluff (Cheat) Game Backend Roadmap

Bluff (also known as Cheat or I Doubt It) is a multiplayer card game centered around deception. It is an excellent project for learning real-time web development because it has simple card logic but rich real-time state interactions (player turns, bluff accusations, and card distribution).

---

## 🏗️ Architectural Overview

We use a **server-authoritative model**:
1. **Server-Authoritative State**: The server maintains the true hand of cards for each player. When a player plays cards, the client sends the card IDs/values to the server along with their claim (e.g., "playing 2 Aces"). The server validates that the player actually holds those cards, updates the game state, and notifies other players.
2. **Real-time Transport**: We use **WebSockets** (STOMP protocol) to broadcast real-time events (turns, card counts, and bluff calls).
3. **Optimized Memory State**: Active game lobbies are stored in memory (or Redis for scaling), and only user accounts/statistics are persisted to a SQL database.

```mermaid
graph TD
    Client1[React Client 1] <-->|STOMP WebSockets| WS[Spring Boot WebSocket Handler]
    Client2[React Client 2] <-->|STOMP WebSockets| WS
    WS <-->|Apply Action & Verify Bluff| GameEngine[Authoritative Game Engine]
    GameEngine <-->|Fast State Read/Write| Redis[(Redis / In-Memory State)]
    GameEngine -->|Save Match Stats| DB[(PostgreSQL / H2 Database)]
```

---

## 🗺️ Step-by-Step Implementation Roadmap

### Milestone 1: Domain Modeling & Core Game Logic
Build the rules of Bluff in pure Java.
- [ ] **Step 1.1: Card & Deck Model**
  - Define `Card` with `Suit` (Clubs, Diamonds, Hearts, Spades) and `Rank` (Ace, 2-10, Jack, Queen, King).
  - Define `Deck` (52 standard cards) and shuffling logic.
- [ ] **Step 1.2: Game Room & Player States**
  - Design a `Player` class containing their hand of cards.
  - Design a `GameSession` to track:
    - Active players.
    - Current player's turn.
    - The **Discard Pile** (cards played face down).
    - The **Current Declared Rank** (e.g., if the current rank is "Queen", players must claim to play Queens).
    - The **Last Play** (who played, what cards they actually played, and what they claimed to play).

### Milestone 2: Game State Transitions (The Game Loop)
Implement the core game flow:
- [ ] **Step 2.1: Card Dealing**
  - Distribute the entire deck evenly among all joined players when the game starts.
- [ ] **Step 2.2: Playing Cards (Making a Claim)**
  - A player selects 1-4 cards from their hand and submits them to the server, declaring them as the current target rank.
  - The server validates:
    - *Is it this player's turn?*
    - *Does the player actually own these cards?*
    - *Are they playing 1-4 cards?*
  - If valid, the cards are removed from the player's hand and added to the top of the discard pile (tracked secretly on the server).
- [ ] **Step 2.3: Bluff Accusation Resolution**
  - After a player makes a play, any other player can call **"Bluff!"** before the next turn starts.
  - The server inspects the *last played cards*:
    - **Lied**: If any of the cards do NOT match the declared rank, the active player must take the entire discard pile into their hand.
    - **Truth**: If all cards match the declared rank, the accuser must take the entire discard pile.
  - The game updates hands, resets the current round pile, and sets the next turn.

### Milestone 3: Real-Time Communication with WebSockets (STOMP)
- [ ] **Step 3.1: WebSocket Setup**
  - Configure WebSocket endpoints and STOMP message broker.
- [ ] **Step 3.2: State Exposure and Privacy**
  - **Crucial Security Rule**: The server must NEVER send the actual contents of the discard pile or other players' hands to a client. The server must serialize a sanitized `GameState` containing:
    - Number of cards in each player's hand.
    - Size of the discard pile.
    - Current turn and current declared rank.
    - *Your own hand* (sent privately to your session only).

### Milestone 4: Concurrency & Timer Management
- [ ] **Step 4.1: Thread Safety**
  - Synchronize lobby entries and turn actions to avoid race conditions.
- [ ] **Step 4.2: Turn & Accusation Timers**
  - Implement a timer (e.g., 10 seconds) after a play for players to call "Bluff!". If no one calls it, the next turn starts automatically.

### Milestone 5: Persistence & Leaderboards
- [ ] **Step 5.1: Database Schema**
  - Store player profiles, wins, losses, and match histories.

### Milestone 6: Redis & Horizontal Scaling
- [ ] **Step 6.1: Redis State Sync**
  - Move active game state out of server memory into Redis to support multi-server horizontally scaled deployments.

---

### Ready to start?
Let's begin by modifying your [`Card.java`](file:///home/pixelnotfound/uno-project/server/src/main/java/com/example/demo/Card.java) to model standard cards instead of Uno cards.
