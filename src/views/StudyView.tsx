import { useEffect, useState } from 'react';
import { useRouter } from '../contexts/RouterContext';
import { useI18n } from '../contexts/I18nContext';
import { db } from '../lib/db';
import type { Quiz, Group } from '../lib/types';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBookOpen, faLayerGroup, faGlobe, faLock, faTimes } from '@fortawesome/free-solid-svg-icons';

import { useToast } from '../contexts/ToastContext';
import { playError } from '../lib/audio';

export const StudyView = () => {
    const { navigate } = useRouter();
    const { t, formatNumber } = useI18n();
    const { showToast } = useToast();
    const [quizzes, setQuizzes] = useState<Quiz[]>([]);
    const [loading, setLoading] = useState(true);

    // Group State
    const [groups, setGroups] = useState<Record<string, Group>>({});
    const [unlockedGroups, setUnlockedGroups] = useState<string[]>([]);
    const [lastPlayedMap, setLastPlayedMap] = useState<Record<string, number>>({});
    const [isMasterUnlocked, setIsMasterUnlocked] = useState(false);

    // Search
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        setIsMasterUnlocked(sessionStorage.getItem('hikari_master_unlocked') === 'true');

        const loadContent = async () => {
            setLoading(true);
            const [allQuizzes, stats, allGroups] = await Promise.all([
                db.getAllQuizzes(false),
                db.getStats(),
                db.getAllGroups()
            ]);

            // Filter out drafts
            const published = allQuizzes.filter(q => q.status === 'published');
            published.sort((a, b) => a.title.localeCompare(b.title));
            setQuizzes(published);

            // Map stats
            const lpMap: Record<string, number> = {};
            if (stats.quizStats) {
                Object.entries(stats.quizStats).forEach(([qid, stat]) => {
                    lpMap[qid] = stat.lastPlayedAt;
                });
            }
            setLastPlayedMap(lpMap);

            // Map groups
            const gMap: Record<string, Group> = {};
            allGroups.forEach(g => gMap[g.id] = g);
            setGroups(gMap);
            setUnlockedGroups(stats.unlockedGroups || []);

            setLoading(false);
        };
        loadContent();
    }, []);

    const handleStartClick = async (quizId: string) => {
        if (isMasterUnlocked) {
            navigate('flashcards', { quizId });
            return;
        }

        const quiz = quizzes.find(q => q.id === quizId);
        if (quiz?.group) {
            const group = groups[quiz.group];
            if (group?.password && !unlockedGroups.includes(quiz.group)) {
                // If master unlock is off and group is locked
                playError();
                showToast(t('runner.groupLocked') + " - " + t('runner.unlockInPractice'), "error");
                return;
            }
        }

        navigate('flashcards', { quizId });
    };

    const filteredQuizzes = quizzes.filter(q =>
        q.title.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const groupedQuizzes = filteredQuizzes.reduce((acc, q) => {
        const group = q.group || 'General';
        if (!acc[group]) acc[group] = [];
        acc[group].push(q);
        return acc;
    }, {} as Record<string, Quiz[]>);

    const groupNames = Object.keys(groupedQuizzes).sort((a, b) => {
        if (a === 'General') return 1;
        if (b === 'General') return -1;
        return a.localeCompare(b);
    });

    return (
        <div className="space-y-8 animate-in fade-in duration-500 h-full flex flex-col">
            <div className="sticky top-0 z-40 bg-dark-900/95 backdrop-blur-md py-4 -mx-6 px-6 md:-mx-8 md:px-8 border-b border-white/5 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 transition-all">
                <div className="flex items-center gap-4">
                    <h2 className="text-4xl font-bold text-white tracking-tight">{t('nav.study')}</h2>
                    <span className="glass px-3 py-1 rounded-full text-xs font-bold text-slate-300 border border-white/10">
                        {formatNumber(filteredQuizzes.length)} {t('library.sets')}
                    </span>
                </div>

                {/* Search Bar */}
                <div className="relative w-full md:w-72">
                    <input
                        type="text"
                        placeholder={t('library.search')}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full glass-input rounded-xl py-3 px-4 pl-10 text-sm focus:ring-2 focus:ring-primary-500/50"
                    />
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                        <FontAwesomeIcon icon={faBookOpen} />
                    </div>
                    {searchTerm && (
                        <button
                            onClick={() => setSearchTerm('')}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
                        >
                            <FontAwesomeIcon icon={faTimes} />
                        </button>
                    )}
                </div>
            </div>

            {loading ? (
                <div className="p-12 text-center text-slate-500 animate-pulse">{t('runner.loading')}</div>
            ) : filteredQuizzes.length === 0 ? (
                <div className="p-12 text-center border-2 border-dashed border-slate-700/50 rounded-3xl text-slate-400 bg-slate-900/20 flex-1 flex flex-col items-center justify-center backdrop-blur-sm">
                    <p className="text-lg font-medium">{t('library.noMatches')}</p>
                </div>
            ) : (
                <div className="pb-32 overflow-y-auto pr-2 custom-scrollbar space-y-10">
                    {groupNames.map(groupName => {
                        const isSingleAndGeneral = groupNames.length === 1 && groupName === 'General';
                        const group = groups[groupName];
                        const isLocked = group?.password && !unlockedGroups.includes(groupName) && !isMasterUnlocked;

                        return (
                            <div key={groupName} className="animate-in fade-in slide-in-from-bottom-4 duration-500 p-6 rounded-2xl border-2 border-slate-700/30 bg-slate-900/20 backdrop-blur-sm">
                                {!isSingleAndGeneral && (
                                    <h3 className="text-2xl font-bold text-slate-200 mb-6 pl-1 flex items-center gap-3">
                                        <span className="w-8 h-8 rounded-lg bg-pink-500/20 text-pink-400 flex items-center justify-center text-sm"><FontAwesomeIcon icon={faLayerGroup} /></span>
                                        {groupName}
                                        {isLocked && <FontAwesomeIcon icon={faLock} className="text-xs text-red-400 ml-2 opacity-50" />}
                                    </h3>
                                )}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                    {groupedQuizzes[groupName].map(q => (
                                        <button
                                            key={q.id}
                                            onClick={() => handleStartClick(q.id)}
                                            className="glass-card p-6 flex flex-col h-full text-left hover:border-pink-500/50 transition-all group relative overflow-hidden"
                                        >
                                            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-pink-500/10 to-transparent rounded-bl-full pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity" />

                                            <div className="flex justify-between items-start mb-4">
                                                <div className="w-12 h-12 rounded-2xl bg-slate-800/50 flex items-center justify-center text-slate-400 group-hover:bg-pink-500 group-hover:text-white transition-colors shadow-inner">
                                                    <FontAwesomeIcon icon={faBookOpen} />
                                                </div>

                                                {/* Status Badge */}
                                                <div>
                                                    {(() => {
                                                        const lastPlayed = lastPlayedMap[q.id] || 0;

                                                        if (!lastPlayed) {
                                                            return (
                                                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-lg text-slate-500 bg-slate-800/50 border border-slate-700/50">
                                                                    {t('status.never')}
                                                                </span>
                                                            );
                                                        }

                                                        const now = Date.now();
                                                        const diff = now - lastPlayed;
                                                        const days = Math.floor(diff / (1000 * 60 * 60 * 24));

                                                        let colorClass = "text-slate-500 bg-slate-800/50";
                                                        let text = "";

                                                        if (days === 0) {
                                                            const hours = Math.floor(diff / (1000 * 60 * 60));
                                                            if (hours < 1) {
                                                                colorClass = "text-emerald-400 bg-emerald-500/10 border border-emerald-500/20";
                                                                text = t('status.justNow');
                                                            } else {
                                                                colorClass = "text-green-400 bg-green-500/10 border border-green-500/20";
                                                                text = t('status.today');
                                                            }
                                                        } else if (days === 1) {
                                                            colorClass = "text-yellow-400 bg-yellow-500/10 border border-yellow-500/20";
                                                            text = t('status.yesterday');
                                                        } else if (days < 7) {
                                                            colorClass = "text-orange-400 bg-orange-500/10 border border-orange-500/20";
                                                            text = t('status.daysAgo', { count: days });
                                                        } else {
                                                            colorClass = "text-red-400 bg-red-500/10 border border-red-500/20";
                                                            text = t('status.daysAgo', { count: days });
                                                        }

                                                        return (
                                                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-lg ${colorClass}`}>
                                                                {text}
                                                            </span>
                                                        );
                                                    })()}
                                                </div>
                                            </div>

                                            <h3 className="font-bold text-lg text-white mb-2 line-clamp-2">{q.title}</h3>

                                            <div className="mt-auto flex items-center gap-3 text-xs text-slate-500">
                                                <span className="bg-slate-800/50 px-2 py-1 rounded-lg border border-white/5 flex items-center gap-1.5">
                                                    <FontAwesomeIcon icon={faLayerGroup} className="text-slate-500" />
                                                    {formatNumber(q.cards.length)} Cards
                                                </span>
                                                <span className="bg-slate-800/50 px-2 py-1 rounded-lg border border-white/5 uppercase flex items-center gap-1.5">
                                                    <FontAwesomeIcon icon={faGlobe} className="text-slate-500" />
                                                    {q.languageTarget}
                                                </span>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
