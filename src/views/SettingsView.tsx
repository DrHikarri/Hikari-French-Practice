import React, { useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { useI18n } from '../contexts/I18nContext';
import { db } from '../lib/db';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMoon, faSun, faGlobe, faDatabase, faTrash, faDownload, faUpload, faExclamationTriangle, faLock, faEye, faEyeSlash, faSave } from '@fortawesome/free-solid-svg-icons';
import clsx from 'clsx';
import { useToast } from '../contexts/ToastContext';
import { ConfirmModal } from '../components/ConfirmModal';

export const SettingsView = () => {
    const { theme, setTheme } = useTheme();
    const { language, setLanguage, t } = useI18n();
    const { showToast } = useToast();
    const [importing, setImporting] = useState(false);

    // Security State
    const [masterPassInput, setMasterPassInput] = useState('');
    const [showMasterPass, setShowMasterPass] = useState(false);

    // Admin Password State
    const [adminPassInput, setAdminPassInput] = useState('');
    const [showAdminPass, setShowAdminPass] = useState(false);

    // Modal State
    const [modalConfig, setModalConfig] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
        confirmText?: string;
        onConfirm: () => void;
    }>({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: () => { },
    });

    const showConfirm = (title: string, message: string, onConfirm: () => void, confirmText?: string) => {
        setModalConfig({
            isOpen: true,
            title,
            message,
            confirmText,
            onConfirm: () => {
                onConfirm();
                setModalConfig(prev => ({ ...prev, isOpen: false }));
            }
        });
    };

    React.useEffect(() => {
        db.getSettings().then(s => {
            setMasterPassInput(s.masterPassword || '');
            setAdminPassInput(s.adminPassword || 'HikariFrench2026');
        });
    }, []);

    const handleSavePassword = async () => {
        const s = await db.getSettings();
        await db.saveSettings({ ...s, masterPassword: masterPassInput });
        showToast(t('action.save'), "success");
    };

    const handleSaveAdminPassword = async () => {
        const s = await db.getSettings();
        await db.saveSettings({ ...s, adminPassword: adminPassInput });
        showToast(t('action.save'), "success");
    };

    const handleExport = async () => {
        const data = await db.exportData();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `hikari_backup_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
    };

    const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        showConfirm(
            t('settings.import'),
            t('settings.importConfirm'),
            () => {
                setImporting(true);
                const reader = new FileReader();
                reader.onload = async (event) => {
                    try {
                        const json = JSON.parse(event.target?.result as string);
                        await db.importData(json);
                        alert(t('settings.importSuccess'));
                        window.location.reload();
                    } catch (err) {
                        alert(t('settings.importFailed') + err);
                    } finally {
                        setImporting(false);
                    }
                };
                reader.readAsText(file);
            },
            t('settings.import')
        );
    };

    const handleReset = () => {
        showConfirm(
            t('settings.reset'),
            t('settings.resetConfirm'),
            async () => {
                await db.resetAll();
                window.location.reload();
            },
            t('action.delete')
        );
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-20">
            <h2 className="text-3xl font-bold text-white mb-6">{t('nav.settings')}</h2>

            {/* Appearance */}
            <section className="bg-dark-900 rounded-2xl p-6 border border-dark-800 shadow-lg">
                <h3 className="text-sm font-bold text-dark-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <FontAwesomeIcon icon={faMoon} /> {t('settings.appearance')}
                </h3>
                <div className="flex bg-dark-950 rounded-xl p-1 border border-dark-800">
                    <button
                        onClick={() => setTheme('light')}
                        className={clsx("flex-1 py-3 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2",
                            theme === 'light' ? "bg-white text-dark-900 shadow-sm" : "text-dark-400 hover:text-white")}
                    >
                        <FontAwesomeIcon icon={faSun} /> {t('theme.light')}
                    </button>
                    <button
                        onClick={() => setTheme('dark')}
                        className={clsx("flex-1 py-3 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2",
                            theme === 'dark' ? "bg-dark-800 text-white shadow-sm border border-dark-700" : "text-dark-400 hover:text-white")}
                    >
                        <FontAwesomeIcon icon={faMoon} /> {t('theme.dark')}
                    </button>
                </div>
            </section>

            {/* Language */}
            <section className="bg-dark-900 rounded-2xl p-6 border border-dark-800 shadow-lg">
                <h3 className="text-sm font-bold text-dark-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <FontAwesomeIcon icon={faGlobe} /> {t('settings.language')}
                </h3>
                <div className="grid grid-cols-3 gap-2">
                    {[
                        { code: 'en', label: 'English', flag: '🇺🇸' },
                        { code: 'fr', label: 'Français', flag: '🇫🇷' },
                        { code: 'ar', label: 'العربية', flag: '🇸🇦' }
                    ].map((lang) => (
                        <button
                            key={lang.code}
                            onClick={() => setLanguage(lang.code as any)}
                            className={clsx(
                                "py-3 px-2 rounded-xl border font-bold text-sm transition-all flex flex-col items-center gap-1",
                                language === lang.code
                                    ? "bg-primary-500/10 border-primary-500 text-primary-400"
                                    : "bg-dark-950 border-dark-800 text-dark-400 hover:border-dark-600 hover:text-white"
                            )}
                        >
                            <span className="text-xl">{lang.flag}</span>
                            <span>{lang.label}</span>
                        </button>
                    ))}
                </div>
            </section>

            {/* Data Management */}
            <section className="bg-dark-900 rounded-2xl p-6 border border-dark-800 shadow-lg">
                <h3 className="text-sm font-bold text-dark-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <FontAwesomeIcon icon={faDatabase} /> {t('settings.data')}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <button onClick={handleExport} className="p-4 rounded-xl bg-dark-950 border border-dark-800 text-dark-200 hover:text-white hover:border-primary-500/50 transition-all flex items-center justify-center gap-2 font-bold">
                        <FontAwesomeIcon icon={faDownload} /> {t('settings.export')}
                    </button>
                    <label className="p-4 rounded-xl bg-dark-950 border border-dark-800 text-dark-200 hover:text-white hover:border-primary-500/50 transition-all flex items-center justify-center gap-2 font-bold cursor-pointer">
                        <FontAwesomeIcon icon={faUpload} />
                        {importing ? "..." : t('settings.import')}
                        <input type="file" onChange={handleImport} accept=".json" className="hidden" disabled={importing} />
                    </label>
                </div>
            </section>

            {/* Admin Controls */}
            <section className="bg-dark-900 rounded-2xl p-6 border border-dark-800 shadow-lg">
                <h3 className="text-sm font-bold text-dark-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <FontAwesomeIcon icon={faLock} /> {t('settings.admin')}
                </h3>

                <div className="mb-6 space-y-4">
                    <p className="text-dark-400 text-sm">{t('settings.adminPassDesc')}</p>
                    <div className="flex gap-2">
                        <div className="relative flex-1">
                            <input
                                type={showAdminPass ? "text" : "password"}
                                placeholder={t('settings.adminPassPlaceholder')}
                                className="w-full bg-dark-950 border border-dark-800 text-white rounded-xl py-3 px-4 outline-none focus:border-primary-500 transition-all pr-12"
                                value={adminPassInput}
                                onChange={(e) => setAdminPassInput(e.target.value)}
                            />
                            <button
                                onClick={() => setShowAdminPass(!showAdminPass)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-400 hover:text-white"
                                title={showAdminPass ? t('action.hide') : t('action.show')}
                            >
                                <FontAwesomeIcon icon={showAdminPass ? faEyeSlash : faEye} />
                            </button>
                        </div>
                        <button
                            onClick={handleSaveAdminPassword}
                            className="bg-primary-600 hover:bg-primary-500 text-white px-6 rounded-xl font-bold transition-all shadow-lg shadow-primary-900/40"
                        >
                            <FontAwesomeIcon icon={faSave} />
                        </button>
                    </div>
                </div>

                <button
                    onClick={() => {
                        localStorage.removeItem('admin_session');
                        window.location.reload();
                    }}
                    className="w-full bg-dark-950 hover:bg-dark-800 border border-dark-800 text-white rounded-xl py-3 font-bold transition-all flex items-center justify-center gap-2"
                >
                    <FontAwesomeIcon icon={faLock} /> {t('settings.logout')}
                </button>
            </section>

            <section className="bg-dark-900 rounded-2xl p-6 border border-dark-800 shadow-lg">
                <h3 className="text-sm font-bold text-dark-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <FontAwesomeIcon icon={faLock} /> {t('settings.security')}
                </h3>
                <div className="space-y-4">
                    <p className="text-dark-400 text-sm">{t('settings.masterPasswordDesc')}</p>
                    <div className="flex gap-2">
                        <div className="relative flex-1">
                            <input
                                type={showMasterPass ? "text" : "password"}
                                placeholder={t('settings.masterPassword')}
                                className="w-full bg-dark-950 border border-dark-800 text-white rounded-xl py-3 px-4 outline-none focus:border-primary-500 transition-all pr-12"
                                value={masterPassInput}
                                onChange={(e) => setMasterPassInput(e.target.value)}
                            />
                            <button
                                onClick={() => setShowMasterPass(!showMasterPass)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-400 hover:text-white"
                                title={showMasterPass ? t('action.hide') : t('action.show')}
                            >
                                <FontAwesomeIcon icon={showMasterPass ? faEyeSlash : faEye} />
                            </button>
                        </div>
                        <button
                            onClick={handleSavePassword}
                            className="bg-primary-600 hover:bg-primary-500 text-white px-6 rounded-xl font-bold transition-all shadow-lg shadow-primary-900/40"
                        >
                            <FontAwesomeIcon icon={faSave} />
                        </button>
                    </div>

                    <div className="pt-4 border-t border-dark-800">
                        <button
                            onClick={() => {
                                showConfirm(
                                    t('settings.forgetUnlocked'),
                                    t('settings.forgetConfirm'),
                                    async () => {
                                        const s = await db.getStats();
                                        await db.saveStats({ ...s, unlockedQuizzes: [], unlockedGroups: [] });
                                        showToast(t('settings.unlockedCleared'), "success");
                                        // Also clear master session
                                        sessionStorage.removeItem('hikari_master_unlocked');
                                    },
                                    t('action.confirmAction')
                                );
                            }}
                            className="w-full bg-dark-950 hover:bg-dark-800 text-dark-400 hover:text-white py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 border border-dark-800 hover:border-dark-600"
                        >
                            <FontAwesomeIcon icon={faLock} /> {t('settings.forgetUnlocked')}
                        </button>
                    </div>
                </div>
            </section>

            {/* Danger Zone */}
            <section className="bg-red-500/5 rounded-2xl p-6 border border-red-500/20 shadow-lg">
                <h3 className="text-sm font-bold text-red-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <FontAwesomeIcon icon={faExclamationTriangle} /> {t('settings.danger')}
                </h3>
                <button
                    onClick={handleReset}
                    className="w-full bg-red-500/10 hover:bg-red-500 hover:text-white text-red-500 border border-red-500/20 rounded-xl py-3 font-bold transition-all flex items-center justify-center gap-2"
                >
                    <FontAwesomeIcon icon={faTrash} /> {t('settings.reset')}
                </button>
            </section>

            <ConfirmModal
                isOpen={modalConfig.isOpen}
                title={modalConfig.title}
                message={modalConfig.message}
                onConfirm={modalConfig.onConfirm}
                onCancel={() => setModalConfig(prev => ({ ...prev, isOpen: false }))}
                confirmText={modalConfig.confirmText}
            />
        </div>
    );
};
