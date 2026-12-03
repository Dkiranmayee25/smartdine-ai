# SmartDine AI 🍽️
### A Real-Time, Location-Aware and Personalized Restaurant Recommendation Platform Using Generative AI and Retrieval-Augmented Generation (RAG)

SmartDine AI is an intelligent restaurant discovery and dining companion platform that helps users find restaurants based on their location, budget, cuisine preferences, dietary requirements, ratings, opening hours and dining context.

It combines real-time restaurant discovery, personalized recommendation algorithms and a Retrieval-Augmented Generation (RAG) pipeline to provide relevant, explainable recommendations grounded in retrieved restaurant information.

> **Project:** Final-Year B.Tech Computer Science & Engineering Project  
> **Application:** SmartDine AI  
> **Repository:** [Dkiranmayee25/smartdine-ai](https://github.com/Dkiranmayee25/smartdine-ai)

---

## ✨ Key Highlights

- **Personalized Restaurant Discovery:** Find restaurants based on location, cuisine, budget, ratings, distance and dietary preferences.
- **AI-Powered Recommendations:** Uses Gemini AI and a multi-stage RAG pipeline to interpret natural-language requests and explain recommendations.
- **Real-Time Places Integration:** Retrieves restaurant information using Google Places API (New).
- **Location-Aware Search:** Supports browser geolocation, distance calculations, nearby discovery and approximate location fallback.
- **Conversational AI Assistant:** Refine restaurant searches through natural-language conversations.
- **Group Dining:** Create shared dining plans, invite participants, vote on restaurants and coordinate decisions.
- **Restaurant Reservations:** Explore reservation workflows and manage dining plans.
- **Dish-Level Search:** Search for individual dishes with menu information, dietary filters and price constraints.
- **Multilingual Interface:** Supports English, Hindi, Kannada, Telugu and Tamil.
- **Personalized Experience:** Includes smart notifications, dining streaks, badges, favourites and annual dining summaries.

---

## 🧠 AI and Recommendation Architecture

SmartDine AI combines retrieval, constraint filtering, ranking and AI-generated explanations.

### RAG Pipeline

The RAG engine follows a structured workflow:

1. **Query Understanding:** Interpret the user's natural-language request.
2. **Constraint Extraction:** Identify cuisine, budget, dietary requirements, location, distance and other preferences.
3. **Geospatial Retrieval:** Retrieve relevant restaurant candidates using location-aware search.
4. **Hard Constraint Filtering:** Exclude candidates that violate mandatory user requirements.
5. **Candidate Ranking:** Rank eligible restaurants using relevance, distance, ratings and preference signals.
6. **Context Construction:** Prepare retrieved restaurant information for AI synthesis.
7. **Gemini Synthesis:** Generate natural-language recommendations using the retrieved context.
8. **Response Validation:** Validate generated recommendations against retrieved candidates and constraints.
9. **Explainable Results:** Present recommendations with supporting information and explanations.

The implementation includes additional pipeline stages for retrieval, ranking, evaluation, guardrails and response validation.

### Recommendation Principles

- Mandatory dietary and budget constraints are treated separately from soft preferences.
- Recommendations are grounded in retrieved restaurant candidates.
- AI-generated responses are validated rather than accepted without checks.
- Location and distance are considered during restaurant ranking.
- Users can refine their preferences through conversational interactions.

---

## 🏗️ System Architecture

```text
                  SMARTDINE AI
                       |
          +------------+------------+
          |                         |
     React Frontend           Express Server
          |                         |
          |                  API & Business Logic
          |                         |
          |          +--------------+--------------+
          |          |              |              |
          |      RAG Engine    Places Service   Auth & RBAC
          |          |              |              |
          |       Gemini AI    Google Places    User / Owner
          |                         |
          |                 Geospatial Search
          |                         |
          +-------------------------+
                       |
             Personalized Results
                       |
        Discovery | Assistant | Group Plans
        Reservations | Notifications | Profile
```

### Frontend

The frontend provides the interactive user experience, including restaurant discovery, search, filters, maps, dashboards and dining features.

### Backend

The Express server manages API requests, authentication, restaurant data, recommendation services, reservations, notifications, AI integrations and access control.

### AI and External Services

- **Gemini API:** AI-assisted query interpretation, conversational recommendations and response synthesis.
- **Google Places API (New):** Restaurant discovery and place information.
- **Open-Meteo:** Weather information for contextual dining suggestions.
- **Web Push:** Browser notification delivery.

---

## 🚀 Features

### 1. Restaurant Discovery

- Search restaurants by name, cuisine or natural-language queries.
- Discover nearby restaurants using location-aware retrieval.
- Filter by price, rating, distance, cuisine and dietary preferences.
- View restaurant details, opening hours, ratings and photos.
- Compare restaurants and save favourites.

### 2. AI Dining Assistant

- Conversational restaurant recommendations.
- Natural-language preference extraction.
- Multi-turn refinement of dining requirements.
- Context-aware recommendation explanations.
- Validation of generated recommendations against retrieved candidates.

### 3. Real-Time Location Intelligence

- Browser-based geolocation.
- Approximate location fallback when precise location is unavailable.
- Reverse geocoding and distance calculations.
- Haversine-based geospatial calculations.
- Location-aware restaurant ranking.
- User controls for location history and privacy.

### 4. Dish-Level Search

- Search for specific dishes rather than only restaurant names.
- Recognize common spelling variations and culinary aliases.
- Extract price and dietary constraints from natural-language queries.
- Explore restaurant menus and dish information.
- Support dish photo uploads with validation and fallback images.

### 5. Group Dining and Collaboration

- Create and share dining plans.
- Invite registered users and guests.
- Combine group dietary restrictions and budget preferences.
- Vote on restaurant options.
- Use an interactive spin wheel to break ties.
- Lock decisions and export calendar invitations.
- Share real-time group updates.

### 6. Restaurant Reservations

- Explore restaurant reservation workflows.
- Manage booking information and reservation status.
- Support restaurant-owner reservation management.
- Apply role-based permissions to reservation operations.

### 7. Restaurant Owner Portal

- Restaurant claiming and approval workflows.
- Manage restaurant details and menus.
- Manage opening hours and reservations.
- View customer reviews and restaurant analytics.
- Enforce restaurant-level data isolation.

### 8. Admin Dashboard

- Platform overview and activity monitoring.
- Restaurant and user management.
- Role management and account moderation.
- Audit logs and administrative controls.
- Application settings and database backup functionality.
- Notification monitoring and testing tools.

### 9. Notifications and Personalization

- Real-time notifications using Server-Sent Events (SSE).
- Web Push notifications using VAPID.
- Contextual meal suggestions based on time and weather.
- User preferences, notification settings and quiet hours.
- Multi-tab notification synchronization.

### 10. Dining Engagement

- Dining streak tracking.
- Achievement badges.
- Verified visit tracking.
- Food Passport experience.
- Annual SmartDine Wrapped dining summary.
- Split-bill estimation and settle-up calculations.

### 11. Live Group Map

- Opt-in location sharing for group dining plans.
- Live, approximate and ETA-only sharing modes.
- Group arrival and readiness information.
- Automatic sharing-window management.
- Location cleanup and privacy safeguards.

### 12. Multilingual Experience

Available languages:

- English
- Hindi
- Kannada
- Telugu
- Tamil

The localization system includes language switching, fallback translations and locale-aware formatting.

### 13. Adaptive Visual Themes

Four interface themes:

- **Daylight:** Bright and fresh.
- **Night:** Dark and refined.
- **Cozy:** Warm and comfortable.
- **Romantic:** Intimate dining atmosphere.

The interface also includes responsive layouts and accessibility-conscious visual settings.

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React 19, TypeScript |
| Styling | Tailwind CSS 4, CSS |
| Build Tool | Vite |
| Backend | Node.js, Express.js |
| Language | TypeScript |
| AI Integration | Google Gemini API |
| Retrieval and Ranking | RAG, TF-IDF, geospatial ranking |
| Location | Browser Geolocation API, Haversine calculations |
| Restaurant Data | Google Places API (New) |
| Charts | Recharts |
| Animations | Motion |
| Notifications | Server-Sent Events, Web Push, VAPID |
| Testing | TypeScript-based test suites |
| Localization | JSON locale files |

---

## 📂 Project Structure

```text
smartdine-ai/
│
├── public/
│   ├── assets/
│   ├── manifest.json
│   └── sw.js
│
├── src/
│   ├── components/
│   │   ├── ui/
│   │   └── romantic/
│   │
│   ├── context/
│   ├── hooks/
│   ├── locales/
│   ├── pages/
│   │   └── admin/
│   │
│   ├── routes/
│   ├── server/
│   │   ├── auth/
│   │   ├── services/
│   │   └── utils/
│   │
│   └── utils/
│
├── reference_rag/
│   ├── backend/
│   ├── smartdine_reference/
│   ├── tests/
│   └── README.md
│
├── report/
│
├── scripts/
│
├── test/
│
├── docs/
│
├── data/                  # Local application data; not committed
│
├── server.ts              # Express application entry point
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── Dockerfile
├── .env.example
└── README.md
```

---

## ⚙️ Getting Started

### Prerequisites

Install the following before running the project:

- Node.js (LTS recommended)
- npm
- Git
- A code editor such as Visual Studio Code

Some integrations require external API credentials.

### 1. Clone the Repository

```bash
git clone https://github.com/Dkiranmayee25/smartdine-ai.git
cd smartdine-ai
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a local `.env` file using the example template.

**Windows Command Prompt:**

```cmd
copy .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

Open `.env` and configure the required credentials.

### 4. Environment Configuration

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Gemini AI integration |
| `GOOGLE_MAPS_API_KEY` | Google Places API (New) |
| `GOOGLE_PLACES_API_KEY` | Alternative Places API key name |
| `PORT` | Application server port |
| `ADMIN_EMAIL` | Seed administrator email |
| `ADMIN_PASSWORD` | Seed administrator password |
| `VAPID_PUBLIC_KEY` | Web Push public key |
| `VAPID_PRIVATE_KEY` | Web Push private key |
| `VAPID_SUBJECT` | Web Push contact identity |
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP server port |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password |
| `SMTP_FROM` | Sender identity for emails |
| `GOOGLE_OAUTH_ENABLED` | Enable or disable Google OAuth |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |

**Important:**

- Keep API keys and passwords in `.env`.
- Never commit `.env` or other real credential files.
- Restrict Google API credentials to the required APIs.
- Use strong administrator credentials.
- Configure production secrets through your hosting provider's environment settings.
- Some features require their corresponding external integrations to be configured.

### 5. Run the Development Server

```bash
npm run dev
```

Open the application at:

```text
http://localhost:3000
```

The server starts through `server.ts` and runs the Vite development integration.

---

## 🧪 Development and Quality Checks

The project includes scripts for development, builds, type checking and validation.

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Build the frontend for production |
| `npm start` | Start the application server |
| `npm run preview` | Preview the Vite production build |
| `npm run lint` | Run TypeScript checking |
| `npm run i18n:check` | Check translation key consistency |
| `npm run theme:check` | Check theme contrast |
| `npm run import:dataset` | Run restaurant dataset import |
| `npm run deduplicate:dataset` | Deduplicate restaurant data |

Automated tests are maintained under the `test/` directory and `reference_rag/tests/`.

> **Note:** The current `package.json` test script references legacy test filenames. Update the script to match the actual files in `test/` before relying on `npm test`.

---

## 🔐 Security and Privacy

Security is an important part of SmartDine AI.

Implemented safeguards include:

- Password hashing and session management.
- HttpOnly session cookies and CSRF protection.
- Role-based access control for users, administrators and restaurant owners.
- Authorization checks for protected resources.
- Rate limiting for sensitive API operations.
- Input validation and sanitization.
- Security response headers.
- Restaurant-level tenant isolation.
- Public response sanitization.
- Credential redaction in administrative logs.
- Location-sharing consent and cleanup controls.

### Environment and Data Safety

The repository excludes sensitive local files, including:

- `.env` files.
- Local database JSON files.
- User-uploaded data.
- Downloaded project archives.

Never commit production credentials, private user records or database backups.

---

## 🌍 External Integrations

### Google Places API (New)

Used for real-time restaurant discovery, nearby search, place information and restaurant photos.

### Google Gemini API

Used for AI-assisted query understanding, conversational interactions and recommendation synthesis.

### Open-Meteo

Provides weather information for contextual dining recommendations and notifications.

### Web Push

Supports browser and device notifications through service workers and VAPID keys.

### Google OAuth

Optional integration for Google-based authentication.

---

## 📚 Documentation

Additional project documentation is available in the repository:

- `SMARTDINE_AI_COMPLETE_PROJECT_REPORT.md`
- `SMARTDINE_AI_COMPLETE_PROJECT_REPORT_REVISED.md`
- `SMARTDINE_AI_COMPLETE_TECHNICAL_EXPLANATION.md`
- `SMARTDINE_AI_GROUP_PRESENTATION_GUIDE.md`
- `SMARTDINE_AI_IMPLEMENTATION_AUDIT.md`
- `docs/`
- `report/`
- `reference_rag/README.md`

These documents provide further information about the project's design, implementation, evaluation and technical decisions.

---

## 🔮 Future Enhancements

Potential areas for further development include:

- More advanced personalization and recommendation evaluation.
- Expanded restaurant and menu data coverage.
- Improved recommendation feedback loops.
- More comprehensive integration and performance testing.
- Production deployment and monitoring improvements.
- Further accessibility and localization enhancements.

---

## 👩‍💻 Project Information

**SmartDine AI** is a final-year academic project focused on combining AI, retrieval-based recommendation, geospatial intelligence and full-stack application development to improve restaurant discovery and dining coordination.

**GitHub:** [Dkiranmayee25/smartdine-ai](https://github.com/Dkiranmayee25/smartdine-ai)

---

*Built with React, TypeScript, Node.js, Express, Gemini AI and Google Places API.*
