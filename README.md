# THE WOOST BACKEND SERVER.

<hr/>

## Overview

<hr/>

### Project Structure

```
├── README.md
├── LICENSE
├── package.json
├── package-lock.json
├── node_modules
├── routes                              # Express Routes
│   ├── auth.routes.ts
│   ├── user.routes.ts
│   └── index.ts
├── config                              # Configuration files
│   ├── env.ts
│   ├── .env.development.local
│   ├── env.example.local
│   └── .env.production.local
├── controller                          # Server logic
│   ├── auth.controller.ts
│   ├── user.controller.ts
│   └── index.ts
├── database                            # Database related files
│   └── mongodb.ts
├── middleware                          # Middleware files
│   ├── auth.middleware.ts
│   ├── error.middleware.ts
│   └── index.ts
├── models                              # Model files
│   ├── user.model.ts
│   └── index.ts
├── others                          # Contains other files
│   ├── social-login.ts
│   └── index.ts
└── index.ts                            # Entry point
```

### Getting Started.

Before you begin, ensure you have the following installed on your system:
<li>Node.js</li>
<li>MongoDB</li>
<li>Bun runtime</li>
<li>A text-editor or an IDE</li>
<li>Typescript</li>
<li>An API testing tool like HTTPie, Postman or Aqua</li>

### Prerequisites Installation
1. ### NodeJS:
To install Node.js, you can use the following commands based on your operating system:
- **For Windows:**
  Download the installer from the [Node.js website](https://nodejs.org/en/download/) and run it.
- **For macOS:**
  You can use Homebrew to install Node.js:
  ```bash
  brew install node
  ```
- **For Linux:**
- You can use the package manager for your distribution. For example, on Ubuntu:
  ```bash
  sudo apt update
  sudo apt install nodejs npm
  ```

2. ### MongoDB:
To get started to the MongoDB, please follow the official documentation for your operating system and create an account.
Then make a request to the admin for access into the mongodb atlas organisation.

3. Bun
To install bun, you can go to the [Bun website](https://bun.sh/) and follow the installation instructions for your operating system. Alternatively, you can use the following command:


### Installation

1. Clone the repository

```bash
  git clone https://github.com/women-app-project/woost-backend-server.git
```

2. Install all necessary packages

```bash
  bun install
```

3. Start the nodemon server

```bash
   nodemon index.ts
 ```

4. Create a branch
5. copy the .env.example.local and update it with your environment variables into the .env.development.local file
6. Make changes
7. Push to GitHub
8. Open a Pull Request

### Commit Rules

We follow conventional commit messages, without which you would not be able to make a commit. Here's a quick overview:

<li>fix: A bug fix.</li>

    Example: fix: correct typo in user model

<li>feat: A new feature for the user.</li>

    Example: feat: add user authentication module

<li>docs: Documentation changes.</li>

    Example: docs: update README with setup instructions

<li>refactor: Code changes that neither fix a bug nor add a feature.</li>

    Example: refactor: simplify user service logic

<li>chore: Changes to the build process or auxiliary tools, or changes that do not directly impact the codebase.</li>

    Example: chore: update dependencie

## How the code works
### Authentication
The authentication controller is located in the `controller/auth.controller.ts` file. It handles user registration and login. The routes for authentication are defined in `routes/auth.routes.ts`.
<img src="">
### User Management
The user management controller is located in the `controller/user.controller.ts` file. It handles user profile retrieval and updates. The routes for user management are defined in `routes/user.routes.ts`.
### Middleware
The middleware files are located in the `middleware` directory. They handle authentication checks and error handling. The authentication middleware is used to protect routes that require user authentication.





# THE WOOST FRONTEND APPLICATION

<hr/>

## Overview

The Woost Frontend Application is a React Native mobile app built with Expo, designed to help women track their menstrual cycles, predict future periods, and monitor reproductive health. The application features period tracking, cycle predictions, symptom logging, and a comprehensive user profile management system.

<hr/>

### Project Structure

```
├── README.md
├── LICENSE
├── package.json
├── package-lock.json
├── node_modules
├── app                                # Main app screens (Expo Router)
│   ├── (app)                          # Authenticated app routes
│   │   ├── (daily)                    # Daily tracking screens
│   │   │   └── daily-log.tsx          # Daily logging screen
│   │   ├── (home)                     # Home screens
│   │   │   └── index.tsx              # Main home screen
│   │   ├── (profile_setup)            # Profile setup screens
│   │   │   └── start-date.tsx         # Period start date screen
│   │   ├── (settings)                 # Settings screens
│   │   │   └── edit-dates.tsx         # Date editing screen
│   │   └── _layout.tsx                # Authenticated layout with bottom tabs
│   ├── (auth)                         # Authentication screens
│   │   ├── login.tsx                  # Login screen
│   │   ├── register.tsx               # Register screen
│   │   └── _layout.tsx                # Auth layout
│   └── _layout.tsx                    # Root layout
├── assets                             # Image and static assets
│   ├── images
│   └── fonts
├── components                         # Reusable UI components
│   ├── ui                             # Core UI components
│   ├── forms                          # Form components
│   └── calendar                       # Calendar components
├── context                            # React Context providers
│   ├── auth_context.tsx               # Authentication context
│   └── profile_context.tsx            # User profile context
├── services                           # API service layer
│   ├── auth.service.ts
│   ├── user.service.ts
│   └── monthly-period.service.ts      # Period tracking service
├── types                              # TypeScript type definitions
│   └── index.ts
├── utils                              # Utility functions
│   ├── calendar-utils.ts
│   └── validation-utils.ts
└── app.json                           # Expo configuration
```

### Getting Started

Before you begin, ensure you have the following installed on your system:
<li>Node.js (v18 or newer)</li>
<li>npm or Yarn package manager</li>
<li>Expo CLI</li>
<li>A text-editor or an IDE (VS Code recommended)</li>
<li>TypeScript</li>
<li>iOS Simulator (for Mac) or Android Emulator or physical device with expo go installed</li>

### Prerequisites Installation

1. ### NodeJS:
To install Node.js, you can use the following commands based on your operating system:
- **For Windows:**
  Download the installer from the [Node.js website](https://nodejs.org/en/download/) and run it.
- **For macOS:**
  You can use Homebrew to install Node.js:
  ```bash
  brew install node
  ```
- **For Linux:**
  You can use the package manager for your distribution. For example, on Ubuntu:
  ```bash
  sudo apt update
  sudo apt install nodejs npm
  ```

2. ### Expo CLI:
After installing Node.js, you can install Expo CLI globally using npm:
```bash
npm install -g expo-cli
```

3. ### Mobile Development Tools
- **For iOS development (Mac only):**
  Install Xcode from the App Store
  
- **For Android development:**
  Install Android Studio from the [Android Developer website](https://developer.android.com/studio)
  
### Installation

1. Clone the repository

```bash
  git clone https://github.com/women-app-project/women-project.git
```

2. Install all necessary packages

```bash
  npm install
```

3. Start the Expo development server

```bash
  npm start
```

4. Create a branch
5. Make changes
6. Push to GitHub
7. Open a Pull Request

### Commit Rules

We follow conventional commit messages, without which you would not be able to make a commit. Here's a quick overview:

<li>fix: A bug fix.</li>

    Example: fix: correct date formatting in calendar view

<li>feat: A new feature for the user.</li>

    Example: feat: add symptom tracking functionality

<li>docs: Documentation changes.</li>

    Example: docs: update README with setup instructions

<li>refactor: Code changes that neither fix a bug nor add a feature.</li>

    Example: refactor: simplify profile context logic

<li>chore: Changes to the build process or auxiliary tools, or changes that do not directly impact the codebase.</li>

    Example: chore: update react dependencies

## How the code works

### Navigation
The app uses Expo Router for navigation, located in the app directory. The navigation structure follows a nested approach:
- _layout.tsx - Root layout
- _layout.tsx - Authentication stack
- _layout.tsx - Main app with bottom tabs

### State Management
The app uses React Context for state management:
- auth_context.tsx - Handles user authentication state and token management
- profile_context.tsx - Manages user profile data and period tracking functionality

### API Integration
API services in the `services` directory handle communication with the backend:
- `auth.service.ts` - Authentication API calls
- `user.service.ts` - User profile management
- `monthly-period.service.ts` - Period tracking data persistence

### Period Tracking Data Flow
The period tracking system follows this data flow:
1. User inputs period data through `daily-log.tsx` or `edit-dates.tsx`
2. The data is processed in `profile_context.tsx` (calculating cycle phases)
3. Processed data is sent to backend via `monthly-period.service.ts`
4. Updated data is stored in context state and displayed in the calendar and home screens

## Recent Contributions

### Frontend-Backend Integration
Enhanced the communication between the frontend React Native application and the backend server, with focus on period tracking data persistence.

#### Period Tracking Data Persistence
- **fix**: Resolved MongoDB validation errors in monthly records saving functionality
- **refactor**: Restructured `saveMonthlyRecordToBackend` function to properly format data for the API
- **feat**: Implemented robust date handling for cycle phases (follicular, ovulatory, luteal)

#### JSON Data Handling Improvements
- **fix**: Resolved JSON serialization issues with Map objects in daily records
- **feat**: Added type safety and data validation for API payloads
- **refactor**: Created data adapters to ensure consistent formats between frontend and backend

#### API Compatibility Layer
- **feat**: Built payload transformation logic to match backend expectations
- **fix**: Corrected field name mismatches between frontend models and API requirements
- **refactor**: Implemented proper date formatting with time components (T00:00:00.000Z, T23:59:59.999Z)

#### Enhanced Error Handling
- **fix**: Added comprehensive error logging for API communication
- **feat**: Implemented fallback mechanisms for offline data storage
- **docs**: Added code documentation for backend integration points









