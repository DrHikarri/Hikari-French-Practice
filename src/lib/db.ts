import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Quiz, Asset, UserStats, AppSettings, ID, Group, UserProfile } from './types';

interface HikariDB extends DBSchema {
    quizzes: {
        key: ID;
        value: Quiz;
        indexes: { 'by-status': string; 'by-deleted': number };
    };
    groups: {
        key: ID;
        value: Group;
    };
    users: {
        key: string; // username
        value: UserProfile;
    };
    assets: {
        key: ID;
        value: Asset;
    };
    stats: {
        key: string;
        value: UserStats;
    };
    settings: {
        key: string;
        value: AppSettings;
    };
}

const DB_NAME = 'hikari-french-db';
const DB_VERSION = 3;

let dbPromise: Promise<IDBPDatabase<HikariDB>>;

export const getDB = () => {
    if (!dbPromise) {
        dbPromise = openDB<HikariDB>(DB_NAME, DB_VERSION, {
            upgrade(db, oldVersion, _newVersion, _transaction) {
                // Quizzes store
                if (oldVersion < 1) {
                    const quizStore = db.createObjectStore('quizzes', { keyPath: 'id' });
                    quizStore.createIndex('by-status', 'status');
                    quizStore.createIndex('by-deleted', 'deletedAt');

                    // Assets store
                    db.createObjectStore('assets', { keyPath: 'id' });

                    // Stats store (singleton)
                    db.createObjectStore('stats');

                    // Settings store (singleton)
                    db.createObjectStore('settings');
                }

                if (oldVersion < 2) {
                    db.createObjectStore('groups', { keyPath: 'id' });
                }

                if (oldVersion < 3) {
                    db.createObjectStore('users', { keyPath: 'username' });
                }
            },
        });
    }
    return dbPromise;
};

// Initial Data
export const INITIAL_STATS: UserStats = {
    totalXP: 0,
    level: 1,
    currentStreakDays: 0,
    lastStudyDate: 0,
    quizStats: {},
    unlockedQuizzes: [],
    unlockedGroups: [],
    xpHistory: {},
};

export const INITIAL_SETTINGS: AppSettings = {
    interfaceLanguage: 'en',
    theme: 'auto',
    ttsVoicePreference: {},
    masterPassword: '',
    adminPassword: 'HikariFrench2026',
};

// In-Memory Guest Stats
let guestStats: UserStats = JSON.parse(JSON.stringify(INITIAL_STATS));
let isGuestMode = localStorage.getItem('hikari_user') === 'Guest';

// API
export const db = {
    // Auth
    setGuestMode(isGuest: boolean) {
        isGuestMode = isGuest;
        if (isGuest) {
            // Reset guest stats on new session
            guestStats = JSON.parse(JSON.stringify(INITIAL_STATS));
        }
    },

    isGuest() {
        return isGuestMode;
    },

    async registerUser(profile: UserProfile): Promise<void> {
        await (await getDB()).put('users', profile);
    },

    async getUser(username: string): Promise<UserProfile | undefined> {
        return (await getDB()).get('users', username);
    },

    async getUserByEmail(email: string): Promise<UserProfile | undefined> {
        const users = await this.getAllProfiles();
        return users.find(u => u.email && u.email.toLowerCase() === email.toLowerCase());
    },

    async getAllProfiles(): Promise<UserProfile[]> {
        return (await getDB()).getAll('users');
    },

    async updateUser(profile: UserProfile): Promise<void> {
        await (await getDB()).put('users', profile);
    },

    async deleteUser(username: string): Promise<void> {
        const _db = await getDB();
        await _db.delete('users', username);
        await _db.delete('stats', `userStats_${username}`);
    },

    // Quizzes
    async getQuiz(id: ID): Promise<Quiz | undefined> {
        return (await getDB()).get('quizzes', id);
    },
    async getAllQuizzes(includeDeleted = false): Promise<Quiz[]> {
        const all = await (await getDB()).getAll('quizzes');
        if (includeDeleted) return all;
        return all.filter(q => !q.deletedAt);
    },
    async saveQuiz(quiz: Quiz): Promise<ID> {
        await (await getDB()).put('quizzes', quiz);
        return quiz.id;
    },
    async deleteQuizSoft(id: ID): Promise<void> {
        const quiz = await this.getQuiz(id);
        if (quiz) {
            quiz.deletedAt = Date.now();
            await this.saveQuiz(quiz);
        }
    },
    async deleteQuizHard(id: ID): Promise<void> {
        await (await getDB()).delete('quizzes', id);
    },

    // Assets
    async getAsset(id: ID): Promise<Asset | undefined> {
        return (await getDB()).get('assets', id);
    },
    async saveAsset(asset: Asset): Promise<ID> {
        await (await getDB()).put('assets', asset);
        return asset.id;
    },
    async deleteAsset(id: ID): Promise<void> {
        await (await getDB()).delete('assets', id);
    },

    // Groups
    async getGroup(id: ID): Promise<Group | undefined> {
        return (await getDB()).get('groups', id);
    },
    async saveGroup(group: Group): Promise<ID> {
        await (await getDB()).put('groups', group);
        return group.id;
    },
    async getAllGroups(): Promise<Group[]> {
        return (await getDB()).getAll('groups');
    },
    async deleteGroup(id: ID): Promise<void> {
        await (await getDB()).delete('groups', id);
    },
    async getUniqueGroupNames(): Promise<string[]> {
        const _db = await getDB();
        const groups = await _db.getAll('groups');
        const quizzes = await _db.getAll('quizzes');

        const names = new Set<string>();
        groups.forEach(g => names.add(g.id));
        quizzes.forEach(q => {
            if (q.group) names.add(q.group);
        });

        return Array.from(names).sort();
    },

    // Stats
    async getStats(): Promise<UserStats> {
        if (isGuestMode) {
            return { ...guestStats };
        }
        const username = localStorage.getItem('hikari_user') || 'default';
        const s = await (await getDB()).get('stats', `userStats_${username}`);
        return s || { ...INITIAL_STATS };
    },
    async saveStats(stats: UserStats): Promise<void> {
        if (isGuestMode) {
            guestStats = stats;
            return;
        }
        const username = localStorage.getItem('hikari_user') || 'default';
        await (await getDB()).put('stats', stats, `userStats_${username}`);

        // Update lastActiveAt
        const user = await this.getUser(username);
        if (user) {
            user.lastActiveAt = Date.now();
            await this.registerUser(user);
        }
    },

    async updateUserProgress(xpEarned: number, quizId: ID, score: number): Promise<UserStats> {
        console.log(`[DB] updateUserProgress called. XP: ${xpEarned}, Quiz: ${quizId}, Score: ${score}`);
        const stats = await this.getStats();
        console.log(`[DB] Current stats before update:`, JSON.stringify(stats));

        // Update XP
        stats.totalXP += xpEarned;

        // Update Daily XP History
        const todayStr = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
        if (!stats.xpHistory) stats.xpHistory = {}; // Backfill if missing
        stats.xpHistory[todayStr] = (stats.xpHistory[todayStr] || 0) + xpEarned;

        // Update Level (Simple calculation: level = 1 + sqrt(XP / 100))
        stats.level = Math.floor(1 + Math.sqrt(stats.totalXP / 100));

        // Update Quiz Stats
        if (!stats.quizStats[quizId]) {
            stats.quizStats[quizId] = {
                timesPlayed: 0,
                lastScore: 0,
                highestScore: 0,
                lastPlayedAt: 0,
                history: []
            };
        }
        const qs = stats.quizStats[quizId];
        qs.timesPlayed++;
        qs.lastScore = score;
        qs.highestScore = Math.max(qs.highestScore, score);
        qs.lastPlayedAt = Date.now();
        qs.history.push({ score, date: Date.now() });
        if (qs.history.length > 10) qs.history.shift();

        // Update Streak
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

        const lastDate = new Date(stats.lastStudyDate);
        const lastStudyDay = new Date(lastDate.getFullYear(), lastDate.getMonth(), lastDate.getDate()).getTime();

        const oneDay = 24 * 60 * 60 * 1000;

        console.log(`[DB] Streak check. Today: ${today}, Last: ${lastStudyDay}, Diff: ${today - lastStudyDay}`);

        if (today === lastStudyDay) {
            // Same day, do nothing to streak
        } else if (today - lastStudyDay === oneDay) {
            // Consecutive day
            stats.currentStreakDays++;
        } else if (today > lastStudyDay) {
            // Missed a day or more (or first time)
            if (stats.lastStudyDate === 0) {
                stats.currentStreakDays = 1;
            } else {
                // Reset if missed more than 1 day
                // Wait, implies diff > oneDay
                stats.currentStreakDays = 1;
            }
        }

        stats.lastStudyDate = Date.now();

        await this.saveStats(stats);
        console.log(`[DB] Stats saved. New XP: ${stats.totalXP}`);
        return stats;
    },

    async recordCardAction(quizId: ID, cardId: ID, isCorrect: boolean, score?: number): Promise<void> {
        const stats = await this.getStats();
        if (!stats.quizStats[quizId]) {
            stats.quizStats[quizId] = {
                timesPlayed: 0,
                lastScore: 0,
                highestScore: 0,
                lastPlayedAt: 0,
                history: [],
                cardStats: {}
            };
        }

        const qs = stats.quizStats[quizId];
        if (!qs.cardStats) qs.cardStats = {};

        if (!qs.cardStats[cardId]) {
            qs.cardStats[cardId] = { correct: 0, incorrect: 0, lastScore: 0 };
        }

        if (isCorrect) {
            qs.cardStats[cardId].correct++;
        } else {
            qs.cardStats[cardId].incorrect++;
        }

        if (score !== undefined) {
            qs.cardStats[cardId].lastScore = score;
        }

        await this.saveStats(stats);
    },

    getCurrentUser(): string {
        if (isGuestMode) return 'Guest';
        return localStorage.getItem('hikari_user') || 'default';
    },

    setCurrentUser(username: string) {
        if (username === 'Guest') {
            this.setGuestMode(true);
            localStorage.setItem('hikari_user', 'Guest');
            return;
        }
        this.setGuestMode(false);
        if (!username) {
            localStorage.removeItem('hikari_user');
            return;
        }
        localStorage.setItem('hikari_user', username);
    },

    async getAllUsers(): Promise<string[]> {
        // Return usernames from profiles instead of stats keys
        const profiles = await this.getAllProfiles();
        return profiles.map(p => p.username);
    },

    // Settings
    async getSettings(): Promise<AppSettings> {
        const s = await (await getDB()).get('settings', 'globalSettings');
        return s || INITIAL_SETTINGS;
    },
    async saveSettings(settings: AppSettings): Promise<void> {
        await (await getDB()).put('settings', settings, 'globalSettings');
    },

    // Export help
    // Export / Import
    async exportData() {
        const _db = await getDB();

        // Stores with keyPath (values contain keys)
        const quizzes = await _db.getAll('quizzes');
        const assets = await _db.getAll('assets');
        const groups = await _db.getAll('groups');
        const users = await _db.getAll('users');

        // Stores without keyPath (need to pair keys and values)
        const statsKeys = await _db.getAllKeys('stats');
        const statsVals = await _db.getAll('stats');
        const stats = statsKeys.map((k, i) => ({ key: k, value: statsVals[i] }));

        const settingsKeys = await _db.getAllKeys('settings');
        const settingsVals = await _db.getAll('settings');
        const settings = settingsKeys.map((k, i) => ({ key: k, value: settingsVals[i] }));

        return { quizzes, assets, groups, users, stats, settings };
    },

    async importData(data: any) {
        const _db = await getDB();

        // Validate basic structure (loose check)
        if (!data.quizzes && !data.assets && !data.users) throw new Error("Invalid format");

        // Restore Stores with keyPath
        if (Array.isArray(data.quizzes)) {
            for (const q of data.quizzes) await _db.put('quizzes', q);
        }
        if (Array.isArray(data.assets)) {
            for (const a of data.assets) await _db.put('assets', a);
        }
        if (Array.isArray(data.groups)) {
            for (const g of data.groups) await _db.put('groups', g);
        }
        if (Array.isArray(data.users)) {
            for (const u of data.users) await _db.put('users', u);
        }

        // Restore Stats (Handle both old single-object and new array-of-pairs formats)
        if (Array.isArray(data.stats)) {
            for (const s of data.stats) {
                if (s.key && s.value) await _db.put('stats', s.value, s.key);
            }
        } else if (data.stats) {
            // Backward compatibility for single user export
            await this.saveStats(data.stats);
        }

        // Restore Settings
        if (Array.isArray(data.settings)) {
            for (const s of data.settings) {
                if (s.key && s.value) await _db.put('settings', s.value, s.key);
            }
        } else if (data.settings) {
            await this.saveSettings(data.settings);
        }
    },

    async getStatsForUser(username: string): Promise<UserStats> {
        const s = await (await getDB()).get('stats', `userStats_${username}`);
        return s || { ...INITIAL_STATS };
    },

    async getAllUserStats(): Promise<{ username: string; xp: number; level: number; streak: number }[]> {
        const users = await this.getAllUsers();
        const results = [];
        for (const user of users) {
            // Skip admin from leaderboard if desired, or keep them. 
            // Usually admin is for testing, but let's include everyone.
            const stats = await this.getStatsForUser(user);
            results.push({
                username: user,
                xp: stats.totalXP,
                level: stats.level,
                streak: stats.currentStreakDays
            });
        }
        return results.sort((a, b) => b.xp - a.xp);
    },

    async resetAll() {
        const _db = await getDB();
        await _db.clear('quizzes');
        await _db.clear('assets');
        await _db.clear('stats');
        await _db.clear('settings');
        // We do NOT clear users here to prevent lockout, or maybe we should?
        // Let's clear users for a true Factory Reset.
        await _db.clear('users');

        await this.saveStats(INITIAL_STATS);
        await this.saveSettings(INITIAL_SETTINGS);
    }
    // No "users" clear here, usually you keep users? Or clear all. 
    // "Reset App" might imply Factory Reset.
};
