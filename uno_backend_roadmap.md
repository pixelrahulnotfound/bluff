# Production-Level Multiplayer Uno Game Backend Roadmap

Building a real-time multiplayer game like Uno at a production level requires careful consideration of real-time protocols, server-authoritative state validation, concurrency, scale, and system observability.

Below is the step-by-step blueprint we will use to build your Uno backend using **Java / Spring Boot** (since your repository is configured with a Spring Boot Maven project).

---

## 🏗️ Architectural Overview

A production-grade multiplayer game backend follows a **server-authoritative model**:
1. **Server-Authoritative State**: The server maintains the true game state. Clients only send **intents** (e.g., "I want to play Blue 7" or "I want to draw a card"). The server validates the intent, transitions the state, and broadcasts the updated state to all connected players.
2. **Real-time Transport**: We use **WebSockets** (specifically **STOMP** over WebSockets in Spring Boot) for bi-directional, low-latency communication.
3. **High-Performance In-Memory Store**: Active game sessions change rapidly. Rather than writing every single card play to a relational database, we keep active states in memory (e.g., JVM memory for a single server, or **Redis** for distributed horizontal scaling) and write to a relational database (PostgreSQL/H2) only when the match starts or ends.
4. **Concurrency & Thread Safety**: Multiple players might execute actions at the same time. The backend must handle race conditions (e.g., two players trying to play a card at the exact same split-second).

```mermaid
graph TD
    Client1[React Client 1] <-->|STOMP WebSockets| WS[Spring Boot WebSocket Handler]
    Client2[React Client 2] <-->|STOMP WebSockets| WS
    WS <-->|Validate & Apply State Change| GameEngine[Authoritative Game Engine]
    GameEngine <-->|Fast State Read/Write| Redis[(Redis / In-Memory State)]
    GameEngine -->|Save Match History / User Stats| DB[(PostgreSQL / H2 Database)]
```

---

## 🗺️ Step-by-Step Implementation Roadmap

### Milestone 1: Domain Modeling & Core Game Logic
Before building any networking or controllers, you must model the core Uno rules in pure Java.
- [ ] **Step 1.1: Core Card Domain Model**
  - Define `Card` structure with `Color` (Red, Yellow, Green, Blue, Wild) and `Value` (0-9, Skip, Reverse, Draw 2, Wild, Wild Draw 4).
  - Implement validation logic: can a given card be played on top of the current discard pile?
- [ ] **Step 1.2: Deck & Discard Pile**
  - Model a standard Uno deck (108 cards) and shuffle logic.
  - Implement a method to draw cards, and automatically recycle the discard pile into a new deck if the draw pile runs dry.
- [ ] **Step 1.3: Game Lobby & Room Management**
  - Design a `Room` class representing a lobby of players waiting to play.
  - Design a `GameSession` class to represent an active match (turn index, order direction, current color, active card, stackable draw count).

### Milestone 2: Authoritative State Machine & Validation
Turn management is the heart of a turn-based game backend.
- [ ] **Step 2.1: Turn Management**
  - Implement turn transitions, Skip logic, and Reverse direction changes.
- [ ] **Step 2.2: Event Validation Engine**
  - Create a validator that receives a player action (e.g., `PlayCardAction`) and returns whether it's valid:
    - *Is it actually this player's turn?*
    - *Does the player have this card in their hand?*
    - *Is the card playable according to Uno rules?*
- [ ] **Step 2.3: Action Application**
  - Apply valid actions to transition the state.
  - Handle special card actions:
    - **Skip**: Increments turn counter by 2 instead of 1.
    - **Reverse**: Changes turn increment direction.
    - **Draw 2 / Wild Draw 4**: Appends penalty cards to the next player's hand (or implements stackable house rules if desired).
    - **Wild / Wild Draw 4**: Sets the "active color" of the game to the player's choice.

### Milestone 3: Real-Time Communication with WebSockets (STOMP)
Once the local game logic is sound, expose it via a real-time protocol.
- [ ] **Step 3.1: Configure Spring WebSocket Message Broker**
  - Set up a STOMP endpoint (`/ws-uno`).
  - Configure destinations: `/topic/room.{roomId}` (for broadcasting to all players in a room) and `/queue/player.{playerId}` (for private messages like a player's private hand cards).
- [ ] **Step 3.2: Protocol / Message Schemas (DTOs)**
  - Define incoming payloads: `JoinRoomRequest`, `PlayCardRequest`, `DrawCardRequest`, `CallUnoRequest`.
  - Define outgoing payloads: `GameStateUpdate` (shows turn, card pile, public hand sizes, etc. but hides other players' actual cards to prevent client-side cheating).
- [ ] **Step 3.3: WebSocket Handshake & Security**
  - Establish a connection lifecycle (connecting, heartbeat monitoring, disconnecting).
  - Secure endpoints using standard JWT authentication tokens passed during connection.

### Milestone 4: Concurrency & State Thread-Safety
Multiple client connections make requests concurrently. Your game engine must handle this without race conditions.
- [ ] **Step 4.1: Synchronized State Operations**
  - Implement locking per room (e.g., `ReentrantLock` or `ConcurrentHashMap` for room lists) to ensure that a single room's game state is mutated by only one thread at a time.
- [ ] **Step 4.2: Turn Timeout Scheduler**
  - In a production-level game, players cannot hold the game hostage. If a turn takes more than 15-30 seconds, the backend must auto-draw or auto-play.
  - Implement a `ScheduledExecutorService` or Spring's task scheduler to track turn durations and execute automated moves when timers expire.
- [ ] **Step 4.3: Disconnection & Reconnection Policies**
  - Track user connection states. If a player drops connection mid-game, flag them as "disconnected".
  - Allow a grace period (e.g., 30 seconds) for reconnection before either replacing them with a Bot (simple AI) or forfeiting their turn and continuing.

### Milestone 5: Persistence & Leaderboards
Save long-term statistics and accounts.
- [ ] **Step 5.1: Database Schema & Entities**
  - Create a relational database schema (JPA entities) for `User`, `MatchHistory`, and `Leaderboard`.
- [ ] **Step 5.2: Game Completion Pipeline**
  - When a game ends, compile the score (e.g., sum of remaining cards in other players' hands) and store the results.
  - Update user rankings, win ratios, and exp.
- [ ] **Step 5.3: Authentication API**
  - Create traditional REST endpoints for login, signup, JWT validation, and profile management.

### Milestone 6: Scaling & Production Deployments
How to scale to handle thousands of concurrent rooms.
- [ ] **Step 6.1: Distributed State with Redis**
  - If you run multiple instances of your Spring Boot server behind a load balancer, client 1 and client 2 might connect to different servers.
  - Configure Redis as a shared distributed state store for active game sessions.
  - Configure Redis Pub/Sub to broadcast WebSocket messages across multiple server nodes.
- [ ] **Step 6.2: Logging & Monitoring**
  - Add structured logging to track critical game events (e.g., room creation, game start, card play errors, disconnects).
  - Set up Prometheus metrics endpoints (using Spring Boot Actuator) to track active rooms, socket connections, and request latency.

---

## 🚀 How We Will Work Together

1. **Step-by-Step Learning**: We will tackle one step at a time. I will explain the design patterns, class structures, and algorithms you need to use.
2. **Hands-On Coding**: You will write the actual code files, run compiling steps, and write tests.
3. **Review & Refactor**: Once you write a portion, we will review it, look for bugs (like race conditions or card logic edge cases), and optimize it.

---

### Ready to start?
Let's look at your existing [`Card.java`](file:///home/pixelnotfound/uno-project/server/src/main/java/com/example/demo/Card.java) file. It has the enum `Color` and some basic helper functions but seems to be cut off and incomplete.

**Our First Goal**: Finalize the core domain model of a **Card** and a **Deck**.
