/**
 * ELITE TASK - API SIMULATION MODULE
 * Intercepts calls and persists data in localStorage to simulate real database interactions.
 */

class EliteTaskAPI {
    constructor() {
        this.delayMs = 800; // Simulated latency
        this.initDatabase();
    }

    // Helper: Initialize mock database inside localStorage if empty
    initDatabase() {
        if (!localStorage.getItem('et_initialized')) {
            const initialUser = {
                id: this.generateMockTelegramId(),
                username: "guest_earner",
                first_name: "Elite",
                last_name: "Earner",
                balance: 1.75, // Starting balance to show active state
                todayEarnings: 0.00,
                referralEarnings: 0.50,
                completedTaskCount: 1,
                pendingTaskCount: 0,
                invitedCount: 2,
                dailyStreak: 2,
                isHumanVerified: false,
                avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces"
            };

            const initialTasks = [
                {
                    id: "tg_join_channel",
                    title: "Join Elite Task Announcement Channel",
                    reward: 0.50,
                    type: "telegram",
                    url: "https://t.me/EliteTaskAnnouncements",
                    status: "start", // start, pending_verification, completed
                    description: "Join our official Telegram announcements channel to stay updated on high-paying tasks, payment proofs, and platform events.",
                    groupId: "@elitetaskannouncements"
                },
                {
                    id: "tg_join_group",
                    title: "Join Elite Task Official Chat Group",
                    reward: 0.40,
                    type: "telegram",
                    url: "https://t.me/EliteTaskOfficialChat",
                    status: "start",
                    description: "Join the official discussion group, introduce yourself, and chat with other members of the community.",
                    groupId: "@elitetaskchat"
                },
                {
                    id: "cpa_email_submit",
                    title: "CPA: Verify via Email Submission",
                    reward: 1.50,
                    type: "cpa",
                    url: "https://your-cpa-link.com",
                    status: "start",
                    description: "Click Verify Human, submit your email address on the sponsor page, and complete the sign-up form. Validated instantly."
                },
                {
                    id: "cpa_zip_submit",
                    title: "CPA: Enter ZIP Code to Win Cash Prize",
                    reward: 2.00,
                    type: "cpa",
                    url: "https://your-cpa-link.com",
                    status: "start",
                    description: "Click Verify Human, enter your ZIP code, and complete the 3-question survey. Verification unlocks within 2 minutes."
                },
                {
                    id: "ads_popunder_1",
                    title: "Ad: Visit Sponsor Site (Popunder Ad)",
                    reward: 0.15,
                    type: "ads",
                    url: "#",
                    status: "start",
                    description: "Visit our sponsor site, stay on the page for 15 seconds, and scroll through the content to earn your reward.",
                    adType: "popunder"
                },
                {
                    id: "ads_banner_1",
                    title: "Ad: Check Out Special Social Bar Promo",
                    reward: 0.20,
                    type: "ads",
                    url: "#",
                    status: "start",
                    description: "Click the floating banner, explore the partner page for at least 10 seconds, and claim your balance booster.",
                    adType: "social_bar"
                }
            ];

            const initialTransactions = [
                {
                    id: "tx_init_1",
                    title: "Registration Welcome Bonus",
                    amount: 1.25,
                    type: "deposit",
                    status: "approved",
                    date: this.formatDate(new Date(Date.now() - 24 * 60 * 60 * 1000)) // Yesterday
                },
                {
                    id: "tx_init_2",
                    title: "Referral Commission: Guest_User2",
                    amount: 0.50,
                    type: "deposit",
                    status: "approved",
                    date: this.formatDate(new Date(Date.now() - 12 * 60 * 60 * 1000)) // 12 hours ago
                }
            ];

            const initialReferrals = [
                {
                    id: "ref_1",
                    username: "bdspeedy",
                    first_name: "Mahmud",
                    commission: 0.35,
                    date: "2026-06-12"
                },
                {
                    id: "ref_2",
                    username: "johndoe",
                    first_name: "John",
                    commission: 0.15,
                    date: "2026-06-13"
                }
            ];

            localStorage.setItem('et_user', JSON.stringify(initialUser));
            localStorage.setItem('et_tasks', JSON.stringify(initialTasks));
            localStorage.setItem('et_transactions', JSON.stringify(initialTransactions));
            localStorage.setItem('et_referrals', JSON.stringify(initialReferrals));
            localStorage.setItem('et_initialized', 'true');
        }
    }

    // Helper: Simulate DB Delay
    simulateNetworkDelay() {
        return new Promise(resolve => setTimeout(resolve, this.delayMs));
    }

    // Get User profile
    async fetchUser() {
        await this.simulateNetworkDelay();
        let user = JSON.parse(localStorage.getItem('et_user'));
        
        // Sync with Telegram Web App SDK if accessible
        if (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initDataUnsafe && window.Telegram.WebApp.initDataUnsafe.user) {
            const tgUser = window.Telegram.WebApp.initDataUnsafe.user;
            user.id = tgUser.id || user.id;
            user.username = tgUser.username || user.username;
            user.first_name = tgUser.first_name || user.first_name;
            user.last_name = tgUser.last_name || user.last_name;
            localStorage.setItem('et_user', JSON.stringify(user));
        }
        
        return user;
    }

    // Get tasks list
    async fetchTasks() {
        await this.simulateNetworkDelay();
        return JSON.parse(localStorage.getItem('et_tasks'));
    }

    // Start a task (e.g. click Join, redirect user, set status to pending_verification)
    async startTask(taskId) {
        await this.simulateNetworkDelay();
        let tasks = JSON.parse(localStorage.getItem('et_tasks'));
        const taskIndex = tasks.findIndex(t => t.id === taskId);
        
        if (taskIndex !== -1 && tasks[taskIndex].status === 'start') {
            // Telegram tasks require a user action and then verification
            if (tasks[taskIndex].type === 'telegram') {
                tasks[taskIndex].status = 'pending_verification';
            } else {
                // CPA & Ads are either verified instantly or simulated
                tasks[taskIndex].status = 'pending_verification';
            }
            localStorage.setItem('et_tasks', JSON.stringify(tasks));
        }
        return tasks;
    }

    // Verify task completion and award coins
    async completeTask(taskId) {
        await this.simulateNetworkDelay();
        
        let user = JSON.parse(localStorage.getItem('et_user'));
        let tasks = JSON.parse(localStorage.getItem('et_tasks'));
        let transactions = JSON.parse(localStorage.getItem('et_transactions'));
        
        const task = tasks.find(t => t.id === taskId);
        
        if (!task || task.status === 'completed') {
            throw new Error("Task not found or already completed.");
        }

        // Complete the task in tasks list
        task.status = 'completed';
        
        // Update user balance
        const reward = parseFloat(task.reward);
        user.balance = parseFloat((user.balance + reward).toFixed(2));
        user.todayEarnings = parseFloat((user.todayEarnings + reward).toFixed(2));
        user.completedTaskCount += 1;
        
        // Add transaction ledger entry
        const newTx = {
            id: `tx_${Date.now()}`,
            title: `Completed: ${task.title}`,
            amount: reward,
            type: "deposit",
            status: "approved",
            date: this.formatDate(new Date())
        };
        transactions.unshift(newTx); // Add to top of array

        // Persist updates
        localStorage.setItem('et_user', JSON.stringify(user));
        localStorage.setItem('et_tasks', JSON.stringify(tasks));
        localStorage.setItem('et_transactions', JSON.stringify(transactions));

        return { user, tasks, transactions, earned: reward };
    }

    // Handle withdrawal submission
    async submitWithdrawal(amount, method, account) {
        await this.simulateNetworkDelay();
        
        let user = JSON.parse(localStorage.getItem('et_user'));
        let transactions = JSON.parse(localStorage.getItem('et_transactions'));
        
        amount = parseFloat(amount);
        if (isNaN(amount) || amount < 5.00) {
            throw new Error("Minimum withdrawal amount is $5.00.");
        }
        if (user.balance < amount) {
            throw new Error("Insufficient balance for withdrawal.");
        }

        // Deduct balance
        user.balance = parseFloat((user.balance - amount).toFixed(2));
        
        // Add pending transaction
        const methodLabel = method === 'bkash' ? 'bKash' : method === 'nagad' ? 'Nagad' : 'Binance (USDT)';
        const newTx = {
            id: `tx_${Date.now()}`,
            title: `Withdrawal via ${methodLabel}`,
            amount: amount,
            type: "withdraw",
            status: "pending",
            date: this.formatDate(new Date()),
            account: account
        };
        
        transactions.unshift(newTx);
        
        // Persist
        localStorage.setItem('et_user', JSON.stringify(user));
        localStorage.setItem('et_transactions', JSON.stringify(transactions));

        return { user, transactions };
    }

    // Simulate Human Verification (CPA Lock Release)
    async completeHumanVerification(offerTitle, rewardAmount) {
        await this.simulateNetworkDelay();
        
        let user = JSON.parse(localStorage.getItem('et_user'));
        let transactions = JSON.parse(localStorage.getItem('et_transactions'));
        let tasks = JSON.parse(localStorage.getItem('et_tasks'));
        
        user.isHumanVerified = true;
        
        // Award special verification release bonus ($2.50) + offer reward
        const totalBonus = parseFloat((2.50 + offerAmountFixer(rewardAmount)).toFixed(2));
        user.balance = parseFloat((user.balance + totalBonus).toFixed(2));
        user.todayEarnings = parseFloat((user.todayEarnings + totalBonus).toFixed(2));
        
        // Add transaction entries
        const txVerify = {
            id: `tx_verify_${Date.now()}`,
            title: "Verified Active Human Bonus",
            amount: 2.50,
            type: "deposit",
            status: "approved",
            date: this.formatDate(new Date())
        };
        const txOffer = {
            id: `tx_offer_${Date.now()}`,
            title: `CPA Locker Offer: ${offerTitle}`,
            amount: offerAmountFixer(rewardAmount),
            type: "deposit",
            status: "approved",
            date: this.formatDate(new Date())
        };
        
        transactions.unshift(txOffer);
        transactions.unshift(txVerify);

        // Unlock 2 new high-paying VIP tasks in task list
        const cpaIndex = tasks.findIndex(t => t.id === 'cpa_email_submit');
        if (cpaIndex !== -1) tasks[cpaIndex].status = 'completed';
        const cpa2Index = tasks.findIndex(t => t.id === 'cpa_zip_submit');
        if (cpa2Index !== -1) tasks[cpa2Index].status = 'completed';

        // Add 2 new VIP tasks
        tasks.push({
            id: "vip_telegram_booster",
            title: "💎 Telegram Booster: Join VIP Channel",
            reward: 1.25,
            type: "telegram",
            url: "https://t.me/EliteTaskVIP",
            status: "start",
            description: "Join our exclusive VIP channel. Requires human-verified status. Massive daily checks and coin drops.",
            groupId: "@elitetaskvip"
        });
        tasks.push({
            id: "vip_review_task",
            title: "💎 CPA Survey: Mobile Product Review",
            reward: 3.50,
            type: "cpa",
            url: "https://your-cpa-link.com/vip-review",
            status: "start",
            description: "Submit a complete product review on our sponsor mobile portal. High payout restricted to verified VIP members."
        });

        // Persist
        localStorage.setItem('et_user', JSON.stringify(user));
        localStorage.setItem('et_transactions', JSON.stringify(transactions));
        localStorage.setItem('et_tasks', JSON.stringify(tasks));

        return { user, tasks, transactions, bonus: totalBonus };
    }

    // Helper: Reset Database
    resetDatabase() {
        localStorage.removeItem('et_user');
        localStorage.removeItem('et_tasks');
        localStorage.removeItem('et_transactions');
        localStorage.removeItem('et_referrals');
        localStorage.removeItem('et_initialized');
        this.initDatabase();
    }

    // Utility: Date formatter
    formatDate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        return `${year}-${month}-${day} ${hours}:${minutes}`;
    }

    // Utility: generate mock Telegram User ID
    generateMockTelegramId() {
        return Math.floor(100000000 + Math.random() * 900000000);
    }
}

// Helper utility
function offerAmountFixer(val) {
    const parsed = parseFloat(val);
    return isNaN(parsed) ? 1.00 : parsed;
}

// Bind to window for global access
window.eliteTaskAPI = new EliteTaskAPI();
