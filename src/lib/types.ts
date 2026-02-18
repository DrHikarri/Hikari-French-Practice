export type ID = string;
export type Timestamp = number;
export type PlayOrder = 'inOrder' | 'random';
export type QuizStatus = 'draft' | 'published';
export type LangCode = 'en' | 'fr' | 'ar';
export type ThemeMode = 'light' | 'dark' | 'auto';
export type ViewState = 'dashboard' | 'library' | 'study' | 'flashcards' | 'practice' | 'adminLogin' | 'adminDashboard' | 'adminUsers' | 'quizEditor' | 'settings' | 'trash' | 'login' | 'translator';

export interface Asset {
    id: ID;
    data: string; // Base64 data URI
    type: 'image' | 'audio';
    createdAt: Timestamp;
}

export interface Card {
    id: ID;
    quizId: ID;
    // Prompt
    promptImageId?: ID;      // Link to Asset
    promptHintImageId?: ID;  // Link to Asset (New Requirement)
    promptHintText?: string; // (New Requirement)
    // Target
    targetSentence: string;
    acceptedVariants: string[]; // Alternate correct answers
    // Audio
    audioOverrideId?: ID;    // Link to Asset
}

export interface Quiz {
    id: ID;
    title: string;
    languageTarget: 'fr' | 'en' | 'ar'; // Main language being learned
    cards: Card[]; // Embedded cards
    playOrder: PlayOrder;
    status: QuizStatus;
    passingGoalPercent: number;
    password?: string; // Optional password protection
    group?: string; // Optional grouping (e.g. "Week 1")
    autoStopTimeout?: number; // Silence detection timeout in ms
    createdAt: Timestamp;
    updatedAt: Timestamp;
    deletedAt?: Timestamp; // Soft delete
}

export interface HistoryItem {
    score: number;
    date: number;
}

export interface QuizStat {
    timesPlayed: number;
    lastScore: number;
    highestScore: number;
    lastPlayedAt: Timestamp;
    history: (number | HistoryItem)[]; // Store last 10 scores (backward compatible)
    cardStats?: Record<ID, { correct: number; incorrect: number; lastScore?: number }>; // CardID -> Stats
}

export interface Group {
    id: ID; // The group name (e.g. "Week 1")
    password?: string;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export interface UserProfile {
    username: string;
    passwordHash: string; // Simple hash or plain text for local demo (user asked for "pass")
    createdAt: Timestamp;
    isAdmin?: boolean;
    permissions?: string[]; // 'create_quiz', 'delete_users', 'manage_roles'
    email?: string;
    lastActiveAt: Timestamp;
}

export interface UserStats {
    totalXP: number;
    level: number;
    currentStreakDays: number;
    lastStudyDate: Timestamp; // For streak calculation
    quizStats: Record<ID, QuizStat>; // Keyed by QuizID
    unlockedQuizzes: ID[]; // Quizzes permanently unlocked by user
    unlockedGroups: ID[]; // Groups permanently unlocked by user
    xpHistory: Record<string, number>; // Key: 'YYYY-MM-DD', Value: XP earned
    totalCardsLearned?: number;
}

// Session Snapshot (LocalStorage - Ephemeral)
export interface SessionSnapshot {
    quizId: ID;
    quizUpdatedAt: Timestamp; // Version check
    startedAt: Timestamp;
    lastActiveAt: Timestamp;
    cardsQueue: ID[]; // Array of Card IDs
    currentIndex: number;
    answers: Array<{
        cardId: ID;
        userTranscript: string;
        isCorrect: boolean;
        score: number; // 0-100
        timestamp: Timestamp;
    }>;
}

export interface AppSettings {
    interfaceLanguage: LangCode;
    theme: ThemeMode;
    ttsVoicePreference: Record<string, string>; // language -> voiceURI
    masterPassword?: string; // Global unlock code
    adminPassword?: string; // Admin specific password
}

export const ADMIN_SALT = "hikari-french-salt"; // Simple salt for future logic
