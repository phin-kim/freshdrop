import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import {
    MdHelpOutline,
    MdLockOutline,
    MdOutlineChevronRight,
    // MdOutlineCreditCard,
    MdOutlineLocationOn,
    MdOutlineModeEdit,
    MdOutlineNotifications,
    MdOutlinePerson,
    MdOutlineShoppingBag,
    MdOutlineWarning,
} from 'react-icons/md';
import { useNavigate } from 'react-router';

import DeleteAccountModal from '../Components/Pages/DeleteModal';
import SavedAddresses from '../Components/Pages/SavedAddresses';
import { capitalizeName } from '../Helpers/functions';
import {
    useDeleteAccount,
    useUpdateAvatar,
    useUpdatePreferences,
    useUpdateProfileInfo,
    useUserSession,
} from '../Hooks/useUser';
import { userApi } from '../Library/api';
import { useAuthStore } from '../Store/authStore';
import useErrorStore from '../Store/errorStore';
import useSuccessStore from '../Store/successStore';
import handleApiError from '../Utils/apiError';
import { authClient } from '../lib/auth-client';

export interface UserPreferenceResponse {
    orderEmailOptIn: boolean;
    discountEmailOptIn: boolean;
}
//import createClientLogger from '../Utils/clientLogger';

//const log = createClientLogger('Profile.tsx');

export default function Profile() {
    const logOut = useAuthStore((state) => state.logout);
    const updateAvatar = useUpdateAvatar();
    const updateProfile = useUpdateProfileInfo();
    const updateEmailPref = useUpdatePreferences();
    const signOut = () => {
        logOut();
        navigate('/auth/login');
    };
    const deleteAccount = useDeleteAccount();
    const navigate = useNavigate();
    const setError = useErrorStore((state) => state.setError);
    const setSuccess = useSuccessStore((state) => state.setSuccess);
    const { data: userProfile } = useUserSession();
    const { data: session } = authClient.useSession();

    // 🚨 1. The check you requested 🚨
    const isLoggedIn = !!session;

    const [name, setName] = useState<string>(userProfile?.name || '');
    const [email, setEmail] = useState<string>(userProfile?.email || '');

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [showSavedAddresses, setShowSavedAddresses] = useState(false);
    const [showNotificationPreferences, setShowNotificationPreferences] =
        useState(false);

    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

    const {
        data: preferenceData,
        isLoading,
        isError,
    } = useQuery({
        queryKey: ['user-preferences'],
        queryFn: async () => {
            const response = await userApi.get('/user/preferences');
            return response.data.data;
        },
        staleTime: 1000 * 60 * 5,
    });

    const [overrides, setOverrides] = useState<Partial<UserPreferenceResponse>>(
        {}
    );
    const currentPreferences = {
        orderEmailOptIn:
            overrides.orderEmailOptIn ??
            preferenceData?.orderEmailOptIn ??
            true,
        discountEmailOptIn:
            overrides.discountEmailOptIn ??
            preferenceData?.discountEmailOptIn ??
            true,
    };
    const updateNotificationPreference = (
        backendField: keyof UserPreferenceResponse,
        enabled: boolean
    ) => {
        // Optimistically update local overrides instantly
        setOverrides((prev) => ({ ...prev, [backendField]: enabled }));

        // Fire the mutation to the backend
        updateEmailPref.mutate(
            { [backendField]: enabled },
            {
                onSuccess: () => {
                    // Optional: clear override so it relies on fresh server data next time
                    setOverrides((prev) => {
                        const next = { ...prev };
                        delete next[backendField];
                        return next;
                    });
                },
                onError: () => {
                    // Revert override on failure
                    setOverrides((prev) => {
                        const next = { ...prev };
                        delete next[backendField];
                        return next;
                    });
                    setError('Failed to save preference.');
                },
            }
        );
    };

    //triggered when the user clicks the edit icon
    const handleImageEdit = () => {
        fileInputRef.current?.click();
    };

    const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const localPreview = URL.createObjectURL(file);
            setPreviewUrl(localPreview);
            event.target.value = '';

            updateAvatar.mutate(file, {
                onSuccess: () => {
                    setSuccess('Profile picture updated successfully');
                },
                onError: (error) => {
                    setPreviewUrl(null);
                    handleApiError(error, setError);
                },
            });
        }
    };
    //const user = useAuthStore((state) => state.user);

    // Sync state when user session loads or shifts
    // 2. Instead of an effect, just check if we need to fill the fields
    // when the form renders for the first time after loading finishes
    if (userProfile && !name && !email) {
        setName(userProfile.name || '');
        setEmail(userProfile.email || '');
    }

    const handleSubmit = (e: React.ChangeEvent<HTMLFormElement>) => {
        e.preventDefault();

        updateProfile.mutate(
            {
                nameInput: name, // Trims down your local state string variable securely
                emailInput: email,
                currentEmail: userProfile?.email || undefined,
            },
            {
                onSuccess: (data) => {
                    if (data.emailChangeRequested) {
                        setSuccess(
                            'OTP sent to your new email. Please verify.'
                        );
                        // Redirect to VerifyOtp page
                        navigate('/auth/verify-otp', {
                            state: {
                                email: data.newEmail,
                                isEmailChange: true,
                            },
                        });
                    }
                },
                onError: (error) => {
                    handleApiError(error, setError);
                },
            }
        );
    };
    const handlePasswordChange = async (
        e: React.ChangeEvent<HTMLFormElement>
    ) => {
        e.preventDefault();
        if (!currentPassword || !newPassword) {
            setError('Please fil in both password fields');
            return;
        }
        setIsUpdatingPassword(true);
        try {
            const { error } = await authClient.changePassword({
                newPassword: newPassword,
                currentPassword: currentPassword,
                revokeOtherSessions: true,
            });
            if (error) {
                setError(error.message || 'Failed to update password');
            } else {
                setSuccess(
                    'Password updated successfully. Other devices logged out.'
                );
                setCurrentPassword('');
                setNewPassword('');
            }
        } catch (error) {
            handleApiError(error, setError);
        } finally {
            setIsUpdatingPassword(false);
        }
    };
    const handleConfirmDelete = () => {
        deleteAccount.mutate(undefined, {
            onSuccess: () => {
                setIsDeleteModalOpen(false);
                setSuccess('Your account has been successfully deleted.');
                navigate('/'); // Send them home after deletion
            },
            onError: (error) => {
                setIsDeleteModalOpen(false);
                handleApiError(error, setError);
            },
        });
    };

    const fullName = userProfile?.name;
    const userName = capitalizeName(fullName);
    const defaultAvatar =
        'https://api.dicebear.com/7.x/adventurer/svg?seed=user';
    // Choice Logic:
    // 1. Prioritize local preview if an upload is actively happening
    // 2. Fallback to the permanent DB image link saved via Better Auth
    // 3. Fallback to Dicebear dice illustration if both are empty
    const activeImageSrc = previewUrl || userProfile?.image || defaultAvatar;
    if (!isLoggedIn) {
        return (
            <div className="py-12 text-center">
                <p className="text-on-surface-variant font-bold">
                    Please sign in to view your profile.
                </p>
                <button
                    onClick={() => navigate('/')}
                    className="bg-primary mt-4 rounded-xl px-5 py-2.5 text-xs font-black text-white uppercase"
                >
                    Go Back Home
                </button>
            </div>
        );
    }
    if (isLoading) return <div>Loading preferences...</div>;
    if (isError) return <div>Failed to load preferences.</div>;

    return (
        <>
            <div className="animate-fade-in mx-auto max-w-4xl space-y-8 pb-12">
                {/* Profile Header Card */}
                <section className="border-outline-variant/20 relative flex flex-col items-center overflow-hidden rounded-2xl border bg-white py-8 shadow-sm">
                    {/* Decorative background image */}
                    <div className="pointer-events-none absolute -top-12 -right-12 h-48 w-48 opacity-10">
                        <img
                            alt="Decorative illustration"
                            className="h-full w-full object-contain"
                            src="https://lh3.googleusercontent.com/aida-public/AB6AXuDv5Z2qP1uwzBR51qh2Q3vHpUfhD2rRvgaBTzv3_weIGiMqOVXmX50q3wMeY6_FeAbrH2LRENF-gj2jx8G2NdwEwb45Qf4eqkT1rFp3gL3gPz7Ixj3_YybUthoJVXkOPv_02zwxQTcNrxrq4oVOeb50MYwxvXuph3_8cFXp-qwyY9XujDyowlcFsuOpwVS1ip5C1eVhuiztU81lc2SHkm-ZwW_GrMiSvwIfJWklX3Oo1O308TcAjlpOcwyFoEphwrfYc0acOQvmPg"
                        />
                    </div>

                    <div className="group relative">
                        <div className="border-secondary-container h-32 w-32 rounded-full border-4 bg-white p-1 md:h-36 md:w-36">
                            <img
                                className="h-full w-full rounded-full object-cover"
                                alt="Portrait"
                                src={activeImageSrc}
                            />
                            {updateAvatar.isPending && (
                                <div className="absolute inset-0 flex animate-pulse items-center justify-center rounded-full bg-white/50 text-xs font-semibold text-gray-700">
                                    Saving...
                                </div>
                            )}
                        </div>
                        <button
                            type="button"
                            disabled={updateAvatar.isPending}
                            onClick={handleImageEdit}
                            title="Edit image"
                            className="bg-primary text-on-primary absolute right-1 bottom-1 cursor-pointer rounded-full border-2 border-white p-2 shadow-lg transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:bg-emerald-800/60"
                        >
                            <span className="material-symbols-outlined text-[18px]">
                                <MdOutlineModeEdit />
                            </span>
                        </button>
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={handleImageChange}
                            accept="image/*"
                            className="hidden"
                        />
                    </div>

                    <div className="mt-4 space-y-1 text-center">
                        <h2 className="font-caveat text-on-surface text-4xl leading-none font-black">
                            {userName}
                        </h2>
                        <p className="text-on-surface-variant text-xs font-semibold">
                            Your FreshDrop account for orders, delivery
                            addresses, and wallet activity
                        </p>
                    </div>
                </section>

                {/* Personal Info Form */}
                <form
                    onSubmit={handleSubmit}
                    className="border-outline-variant/15 space-y-5 rounded-2xl border bg-white p-6 shadow-sm"
                >
                    <h3 className="text-on-surface flex items-center gap-2 border-b border-slate-50 pb-3 font-sans text-[17px] font-bold">
                        <span className="material-symbols-outlined text-primary text-[22px]">
                            <MdOutlinePerson />
                        </span>
                        Personal Information
                    </h3>

                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                        <div className="space-y-1.5 text-left text-xs">
                            <label className="block font-extrabold tracking-widest text-[#6B705C] uppercase">
                                FULL NAME
                            </label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="bg-surface-container-low border-outline-variant focus:ring-primary w-full rounded-xl border p-3 font-semibold transition-all focus:border-transparent focus:ring-2 focus:outline-none"
                            />
                        </div>

                        <div className="space-y-1.5 text-left text-xs">
                            <label className="block font-extrabold tracking-widest text-[#6B705C] uppercase">
                                EMAIL ADDRESS
                            </label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="bg-surface-container-low border-outline-variant focus:ring-primary w-full rounded-xl border p-3 font-semibold transition-all focus:border-transparent focus:ring-2 focus:outline-none"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end pt-2">
                        <button
                            type="submit"
                            disabled={updateAvatar.isPending}
                            className="bg-primary cursor-pointer rounded-xl px-8 py-3 text-sm font-bold tracking-wide text-white shadow-md transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#005313] hover:shadow disabled:bg-emerald-800/40"
                        >
                            {updateAvatar.isPending
                                ? 'Saving Settings...'
                                : 'Save Changes'}
                        </button>
                    </div>
                </form>
                <form
                    onSubmit={handlePasswordChange}
                    className="border-outline-variant/15 space-y-5 rounded-2xl border bg-white p-6 shadow-sm"
                >
                    <h3 className="text-on-surface flex items-center gap-2 border-b border-slate-50 pb-3 font-sans text-[17px] font-bold">
                        <span className="material-symbols-outlined text-primary text-[22px]">
                            <MdLockOutline />
                        </span>
                        Security & Password
                    </h3>

                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                        <div className="space-y-1.5 text-left text-xs">
                            <label className="block font-extrabold tracking-widest text-[#6B705C] uppercase">
                                CURRENT PASSWORD
                            </label>
                            <input
                                type="password"
                                placeholder="Enter current password"
                                value={currentPassword}
                                onChange={(e) =>
                                    setCurrentPassword(e.target.value)
                                }
                                className="bg-surface-container-low border-outline-variant focus:ring-primary w-full rounded-xl border p-3 font-semibold transition-all focus:border-transparent focus:ring-2 focus:outline-none"
                            />
                        </div>

                        <div className="space-y-1.5 text-left text-xs">
                            <label className="block font-extrabold tracking-widest text-[#6B705C] uppercase">
                                NEW PASSWORD
                            </label>
                            <input
                                type="password"
                                placeholder="Enter new password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                className="bg-surface-container-low border-outline-variant focus:ring-primary w-full rounded-xl border p-3 font-semibold transition-all focus:border-transparent focus:ring-2 focus:outline-none"
                            />
                        </div>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                        <p className="text-xs font-medium text-slate-500">
                            Changing your password will log you out of all other
                            devices.
                        </p>
                        <button
                            type="submit"
                            disabled={isUpdatingPassword}
                            className="cursor-pointer rounded-xl bg-slate-900 px-8 py-3 text-sm font-bold tracking-wide text-white shadow-md transition-all duration-150 hover:-translate-y-0.5 hover:bg-slate-800 hover:shadow disabled:bg-slate-400"
                        >
                            {isUpdatingPassword
                                ? 'Updating...'
                                : 'Update Password'}
                        </button>
                    </div>
                </form>
                {/* Navigation Options List */}
                <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <button
                        onClick={() => navigate('/history')}
                        className="border-outline-variant/15 hover:border-primary/40 group flex cursor-pointer items-center justify-between rounded-2xl border bg-white p-5 text-left shadow-sm transition-all hover:bg-[#f1f3ff]/40"
                    >
                        <div className="flex items-center gap-4">
                            <div className="bg-secondary-container/60 flex h-10 w-10 items-center justify-center rounded-full">
                                <span className="material-symbols-outlined text-primary text-xl">
                                    <MdOutlineShoppingBag />
                                </span>
                            </div>
                            <div>
                                <span className="text-on-surface block text-sm leading-none font-bold">
                                    My Orders
                                </span>
                                <span className="text-outline mt-1 block text-[10px] font-semibold">
                                    Review historical transactions
                                </span>
                            </div>
                        </div>
                        <span className="material-symbols-outlined text-outline transition-transform group-hover:translate-x-1">
                            <MdOutlineChevronRight />
                        </span>
                    </button>

                    <button
                        onClick={() => setShowSavedAddresses(true)}
                        className="border-outline-variant/15 hover:border-primary/40 group flex cursor-pointer items-center justify-between rounded-2xl border bg-white p-5 text-left shadow-sm transition-all hover:bg-[#f1f3ff]/40"
                    >
                        <div className="flex items-center gap-4">
                            <div className="bg-secondary-container/60 flex h-10 w-10 items-center justify-center rounded-full">
                                <span className="material-symbols-outlined text-primary text-xl">
                                    <MdOutlineLocationOn />
                                </span>
                            </div>
                            <div>
                                <span className="text-on-surface block text-sm leading-none font-bold">
                                    Saved Addresses
                                </span>
                                <span className="text-outline mt-1 block text-[10px] font-semibold">
                                    Edit delivery destinations
                                </span>
                            </div>
                        </div>
                        <span className="material-symbols-outlined text-outline transition-transform group-hover:translate-x-1">
                            <MdOutlineChevronRight />
                        </span>
                    </button>

                    <button
                        type="button"
                        aria-expanded={showNotificationPreferences}
                        aria-controls="notification-preferences"
                        onClick={() =>
                            setShowNotificationPreferences((isOpen) => !isOpen)
                        }
                        className="border-outline-variant/15 hover:border-primary/40 group flex cursor-pointer items-center justify-between rounded-2xl border bg-white p-5 text-left shadow-sm transition-all hover:bg-[#f1f3ff]/40"
                    >
                        <div className="flex items-center gap-4">
                            <div className="bg-secondary-container/60 flex h-10 w-10 items-center justify-center rounded-full">
                                <span className="material-symbols-outlined text-primary text-xl">
                                    <MdOutlineNotifications />
                                </span>
                            </div>
                            <div>
                                <span className="text-on-surface block text-sm leading-none font-bold">
                                    Notification Preferences
                                </span>
                                <span className="text-outline mt-1 block text-[10px] font-semibold">
                                    Choose which emails you receive
                                </span>
                            </div>
                        </div>
                        <span className="material-symbols-outlined text-outline transition-transform group-hover:translate-x-1">
                            <MdOutlineChevronRight />
                        </span>
                    </button>

                    {/*<button className="border-outline-variant/15 hover:border-primary/40 group flex cursor-pointer items-center justify-between rounded-2xl border bg-white p-5 text-left shadow-sm transition-all hover:bg-[#f1f3ff]/40">
                    <div className="flex items-center gap-4">
                        <div className="bg-secondary-container/60 flex h-10 w-10 items-center justify-center rounded-full">
                            <span className="material-symbols-outlined text-primary text-xl">
                                <MdOutlineCreditCard />
                            </span>
                        </div>
                        <div>
                            <span className="text-on-surface block text-sm leading-none font-bold">
                                Payment Methods
                            </span>
                            <span className="text-outline mt-1 block text-[10px] font-semibold">
                                Manage saved credit and M-PESA channels
                            </span>
                        </div>
                    </div>
                    <span className="material-symbols-outlined text-outline transition-transform group-hover:translate-x-1">
                        <MdOutlineChevronRight />
                    </span>
                </button>*/}

                    <button
                        onClick={() => navigate('/support')}
                        className="border-outline-variant/15 hover:border-primary/40 group flex cursor-pointer items-center justify-between rounded-2xl border bg-white p-5 text-left shadow-sm transition-all hover:bg-[#f1f3ff]/40"
                    >
                        <div className="flex items-center gap-4">
                            <div className="bg-secondary-container/60 flex h-10 w-10 items-center justify-center rounded-full">
                                <span className="material-symbols-outlined text-primary text-xl">
                                    <MdHelpOutline />
                                </span>
                            </div>
                            <div>
                                <span className="text-on-surface block text-sm leading-none font-bold">
                                    Help Center
                                </span>
                                <span className="text-outline mt-1 block text-[10px] font-semibold">
                                    24/7 sustainable farmers customer desk
                                </span>
                            </div>
                        </div>
                        <span className="material-symbols-outlined text-outline transition-transform group-hover:translate-x-1">
                            <MdOutlineChevronRight />
                        </span>
                    </button>
                </section>

                <section
                    id="notification-preferences"
                    aria-labelledby="notification-preferences-title"
                    hidden={!showNotificationPreferences}
                    className="border-outline-variant/15 space-y-5 rounded-2xl border bg-white p-6 text-left shadow-sm"
                >
                    <div className="space-y-1 border-b border-slate-50 pb-3">
                        <h3
                            id="notification-preferences-title"
                            className="text-on-surface font-sans text-[17px] font-bold"
                        >
                            Email Notifications
                        </h3>
                        <p className="text-outline text-xs">
                            Choose which emails you would like to receive.
                        </p>
                    </div>
                    {isError && (
                        <div className="rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-600">
                            Failed to load preferences.
                        </div>
                    )}

                    <label className="flex cursor-pointer items-start justify-between gap-4">
                        <span>
                            <span className="text-on-surface block text-sm font-bold">
                                Purchase emails
                            </span>
                            <span className="text-outline mt-1 block text-xs">
                                Receive emails after you place an order.
                            </span>
                        </span>
                        <input
                            type="checkbox"
                            disabled={isLoading || updateEmailPref.isPending}
                            checked={currentPreferences.orderEmailOptIn}
                            onChange={(event) =>
                                updateNotificationPreference(
                                    'orderEmailOptIn',
                                    event.target.checked
                                )
                            }
                            className="accent-primary mt-1 h-5 w-5 shrink-0 cursor-pointer"
                        />
                    </label>

                    <label className="flex cursor-pointer items-start justify-between gap-4">
                        <span>
                            <span className="text-on-surface block text-sm font-bold">
                                Discount emails
                            </span>
                            <span className="text-outline mt-1 block text-xs">
                                Receive emails when products or services are
                                discounted.
                            </span>
                        </span>
                        <input
                            type="checkbox"
                            disabled={isLoading || updateEmailPref.isPending}
                            checked={currentPreferences.discountEmailOptIn}
                            onChange={(event) =>
                                updateNotificationPreference(
                                    'discountEmailOptIn',
                                    event.target.checked
                                )
                            }
                            className="accent-primary mt-1 h-5 w-5 shrink-0 cursor-pointer"
                        />
                    </label>

                    <p className="text-outline text-[11px]">
                        Preferences are connected to your FreshDrop account.
                    </p>
                </section>

                {/* Brand logo illustration banner */}
                <section className="border-outline-variant/15 flex flex-col items-center justify-between gap-4 rounded-2xl border bg-white p-6 shadow-sm md:flex-row">
                    <div className="space-y-1.5 text-center md:text-left">
                        <h4 className="font-caveat text-primary text-3xl font-black">
                            Managing your harvest, simply.
                        </h4>
                        <p className="text-on-surface-variant max-w-sm text-xs">
                            Thank you for buying organic. 80% of all commissions
                            go directly back to small scale farmers and kiosks!
                        </p>
                    </div>
                    <div className="pointer-events-none h-auto w-32 shrink-0 self-center opacity-80">
                        <img
                            alt="Sustainable harvest crop"
                            src="https://lh3.googleusercontent.com/aida-public/AB6AXuDv5Z2qP1uwzBR51qh2Q3vHpUfhD2rRvgaBTzv3_weIGiMqOVXmX50q3wMeY6_FeAbrH2LRENF-gj2jx8G2NdwEwb45Qf4eqkT1rFp3gL3gPz7Ixj3_YybUthoJVXkOPv_02zwxQTcNrxrq4oVOeb50MYwxvXuph3_8cFXp-qwyY9XujDyowlcFsuOpwVS1ip5C1eVhuiztU81lc2SHkm-ZwW_GrMiSvwIfJWklX3Oo1O308TcAjlpOcwyFoEphwrfYc0acOQvmPg"
                            className="h-auto w-full object-contain"
                        />
                    </div>
                </section>
                <section className="border-outline-variant/15 flex flex-col items-center justify-between gap-4 rounded-2xl border bg-white p-6 shadow-sm sm:flex-row">
                    <div className="space-y-1 text-left">
                        <h4 className="text-on-surface font-sans text-[15px] font-bold">
                            Sign Out
                        </h4>
                        <p className="text-outline text-xs font-medium">
                            Safe and secure logout to protect your session
                            credentials on this device.
                        </p>
                    </div>
                    <button
                        onClick={signOut}
                        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#006e1c] px-6 py-3 text-xs font-extrabold tracking-wider text-white uppercase transition-all hover:bg-[#005313] hover:shadow sm:w-auto"
                    >
                        <span className="material-symbols-outlined text-[18px]">
                            logout
                        </span>
                        <span>Logout</span>
                    </button>
                </section>
                {/* Danger Zone Section */}
                <section className="space-y-4 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-left">
                    <div className="text-rose-850 flex items-center gap-2">
                        <span
                            className="material-symbols-outlined font-bold text-rose-600"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                            <MdOutlineWarning />
                        </span>
                        <h3 className="font-sans text-sm font-black tracking-wider uppercase">
                            Danger Zone
                        </h3>
                    </div>
                    <p className="text-xs leading-relaxed font-semibold text-rose-900/80">
                        Permanently delete your FreshDrop account and all
                        associated storage data. This action is irreversible.
                        All rewards credits will be terminated.
                    </p>
                    <button
                        onClick={() => setIsDeleteModalOpen(true)} // 🚨 Open the Modal
                        className="bg-error w-full cursor-pointer rounded-xl px-6 py-3 text-xs font-bold tracking-wider text-white uppercase shadow-sm transition-all hover:bg-rose-800 active:scale-95 md:w-auto"
                    >
                        Delete Account
                    </button>
                </section>
                {showSavedAddresses && (
                    <SavedAddresses
                        isOpen={showSavedAddresses}
                        onClose={() => setShowSavedAddresses(false)}
                    />
                )}
            </div>
            <DeleteAccountModal
                key={isDeleteModalOpen ? 'open' : 'closed'}
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                onConfirmDelete={handleConfirmDelete}
                userName={userProfile?.name || 'User'}
            />
        </>
    );
}
