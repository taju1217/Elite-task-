/**
 * ELITE TASK - APPLICATION CONTROLLER
 * Manages UI rendering, states, click handlers, and Telegram SDK integrations.
 */

// Application state tracker
let currentState = {
    user: null,
    tasks: [],
    transactions: [],
    referrals: [],
    activeTab: 'home',
    selectedWithdrawMethod: 'bkash',
    adClickCount: 0
};

// Initialize app when DOM loads
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

// App Initialization
async function initApp() {
    // 1. Initialize Telegram Web App SDK (if loaded inside Telegram)
    if (window.Telegram && window.Telegram.WebApp) {
        const tg = window.Telegram.WebApp;
        tg.ready();
        tg.expand();
        
        // Match Telegram color themes if supported
        try {
            tg.setHeaderColor('#0B0E14');
            tg.setBackgroundColor('#0B0E14');
        } catch (e) {
            console.log("Could not set colors in TG WebApp framework", e);
        }
        
        // Listen to BackButton events
        tg.BackButton.onClick(() => {
            if (currentState.activeTab === 'withdraw-form') {
                switchTab('wallet');
            } else {
                switchTab('home');
            }
        });
    }

    // 2. Fetch User & System Info
    try {
        await refreshUserData();
        
        // Update referral link text dynamically based on User ID
        const refLinkInput = document.getElementById('referral-link');
        if (refLinkInput && currentState.user) {
            refLinkInput.value = `https://t.me/EliteTaskBot/app?startapp=ref${currentState.user.id}`;
        }

        // Initialize UI values
        updateHeaderUI();
        updateHomeUI();
        renderReferrals();
        
        // Initial setup for withdraw available balance
        updateWithdrawUI();
    } catch (err) {
        console.error("Initialization error:", err);
        showToast("Database synchronization failed.", "error");
    }
}

// Fetch user data from simulated API
async function refreshUserData() {
    currentState.user = await window.eliteTaskAPI.fetchUser();
    currentState.transactions = JSON.parse(localStorage.getItem('et_transactions')) || [];
    currentState.referrals = JSON.parse(localStorage.getItem('et_referrals')) || [];
}

/* ==========================================================================
   UI SYNCRONIZATION METHODS
   ========================================================================== */

function updateHeaderUI() {
    const user = currentState.user;
    if (!user) return;

    // Update Avatar (Handle Telegram avatar fallback)
    const avatarEl = document.getElementById('user-avatar');
    if (avatarEl) {
        avatarEl.src = user.avatar;
    }

    // Update User Name
    const nameEl = document.getElementById('user-name');
    if (nameEl) {
        nameEl.innerText = `${user.first_name} ${user.last_name}`;
    }

    // Update Tier/Rank
    const tierEl = document.getElementById('user-tier');
    if (tierEl) {
        if (user.isHumanVerified) {
            tierEl.innerHTML = '<i class="fa-solid fa-crown text-amber"></i> VIP Golden Tier';
            tierEl.className = 'user-badge vip';
        } else {
            tierEl.innerHTML = '<i class="fa-solid fa-medal text-secondary"></i> Bronze Tier';
            tierEl.className = 'user-badge';
        }
    }
}

function updateHomeUI() {
    const user = currentState.user;
    if (!user) return;

    // Balance Animation Counter
    const balanceCounter = document.getElementById('balance-counter');
    const oldBalance = parseFloat(balanceCounter.innerText) || 0;
    animateValue('balance-counter', oldBalance, user.balance, 600);

    // Earnings Summary
    document.getElementById('today-earnings').innerText = `$${user.todayEarnings.toFixed(2)}`;
    document.getElementById('referral-earnings').innerText = `$${user.referralEarnings.toFixed(2)}`;

    // Statistics Cards
    document.getElementById('stats-completed').innerText = user.completedTaskCount;
    document.getElementById('stats-pending').innerText = user.pendingTaskCount;
    document.getElementById('stats-referrals').innerText = user.invitedCount;
    document.getElementById('stats-streak').innerText = `${user.dailyStreak} Days`;
}

function updateWithdrawUI() {
    const user = currentState.user;
    if (!user) return;

    const withdrawAvail = document.getElementById('withdraw-available-bal');
    if (withdrawAvail) {
        withdrawAvail.innerText = user.balance.toFixed(2);
    }
}


/* ==========================================================================
   ROUTING & PAGE NAVIGATION
   ========================================================================== */

function switchTab(tabId) {
    if (currentState.activeTab === tabId && tabId !== 'withdraw-form') return;

    // Manage simulated popunder ad frequency (Triggers every 4 screen changes)
    currentState.adClickCount++;
    if (currentState.adClickCount % 5 === 0) {
        triggerPopunderAd();
    }

    // Disable all active screens
    const screens = document.querySelectorAll('.app-screen');
    screens.forEach(screen => {
        screen.classList.remove('active');
    });

    // Handle Telegram BackButton visibility
    if (window.Telegram && window.Telegram.WebApp) {
        const tg = window.Telegram.WebApp;
        if (tabId === 'withdraw-form' || tabId === 'tasks' || tabId === 'verify' || tabId === 'wallet' || tabId === 'referrals') {
            tg.BackButton.show();
        } else {
            tg.BackButton.hide();
        }
    }

    // Activate selected screen
    let targetScreen = document.getElementById(`screen-${tabId}`);
    if (targetScreen) {
        targetScreen.classList.add('active');
    }

    // Update Bottom Navigation items active state
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.classList.remove('active');
    });

    // Check if the tab ID corresponds to a primary navigation item
    let indexMap = { 'home': 0, 'tasks': 1, 'verify': 2, 'wallet': 3, 'referrals': 4 };
    let activeNavIndex = indexMap[tabId];
    if (activeNavIndex !== undefined && navItems[activeNavIndex]) {
        navItems[activeNavIndex].classList.add('active');
    }

    currentState.activeTab = tabId;

    // Load data specific to each view
    if (tabId === 'tasks') {
        loadTasksData();
    } else if (tabId === 'wallet') {
        renderTransactions();
        updateWithdrawUI();
    } else if (tabId === 'verify') {
        renderVerificationStatus();
    } else if (tabId === 'referrals') {
        renderReferrals();
    }
}


/* ==========================================================================
   TASKS PAGE LOGIC
   ========================================================================== */

let taskFilter = 'all';

async function loadTasksData() {
    const listContainer = document.getElementById('tasks-list-container');
    const skeleton = document.getElementById('tasks-skeleton');

    // Display Shimmering Skeleton Loader
    listContainer.innerHTML = '';
    skeleton.style.display = 'flex';

    try {
        currentState.tasks = await window.eliteTaskAPI.fetchTasks();
        skeleton.style.display = 'none';
        renderTasksList();
    } catch (err) {
        skeleton.style.display = 'none';
        listContainer.innerHTML = `<div class="empty-state"><i class="fa-solid fa-triangle-exclamation"></i><p>Failed to retrieve tasks: ${err.message}</p></div>`;
    }
}

function filterTasks(category) {
    taskFilter = category;
    
    // Toggle active state of chips
    const chips = document.querySelectorAll('.filter-chip');
    chips.forEach(chip => {
        chip.classList.remove('active');
        if (chip.innerText.toLowerCase().includes(category) || (category === 'all' && chip.innerText === 'All')) {
            chip.classList.add('active');
        }
    });

    renderTasksList();
}

function renderTasksList() {
    const container = document.getElementById('tasks-list-container');
    container.innerHTML = '';

    // Filter tasks array
    const filteredTasks = currentState.tasks.filter(task => {
        if (taskFilter === 'all') return true;
        return task.type === taskFilter;
    });

    if (filteredTasks.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-folder-open text-muted"></i>
                <p>No active tasks found in this category.</p>
            </div>
        `;
        return;
    }

    filteredTasks.forEach(task => {
        // Build card HTML
        const card = document.createElement('div');
        card.className = `task-card category-${task.type}`;
        
        let typeIcon = 'fa-solid fa-list-check';
        if (task.type === 'telegram') typeIcon = 'fa-brands fa-telegram';
        if (task.type === 'cpa') typeIcon = 'fa-solid fa-shield-halved';
        if (task.type === 'ads') typeIcon = 'fa-solid fa-rectangle-ad';

        // Action Button logic based on Status
        let actionButtonHTML = '';
        if (task.status === 'start') {
            actionButtonHTML = `<button class="task-action-btn btn-start" onclick="handleTaskAction('${task.id}')">Start</button>`;
        } else if (task.status === 'pending_verification') {
            actionButtonHTML = `<button class="task-action-btn btn-claim" onclick="handleTaskClaim('${task.id}')">Verify</button>`;
        } else if (task.status === 'completed') {
            actionButtonHTML = `<button class="task-action-btn btn-completed" disabled><i class="fa-solid fa-circle-check"></i> Done</button>`;
        }

        card.innerHTML = `
            <div class="task-type-icon">
                <i class="${typeIcon}"></i>
            </div>
            <div class="task-info">
                <span class="task-title">${task.title}</span>
                <div class="task-reward-box">
                    <span class="task-reward-badge">+$${task.reward.toFixed(2)}</span>
                    <span class="task-tag">${capitalize(task.type)} Task</span>
                </div>
            </div>
            <div class="task-action">
                ${actionButtonHTML}
            </div>
        `;
        container.appendChild(card);
    });
}

// User clicked 'Start' task
function handleTaskAction(taskId) {
    const task = currentState.tasks.find(t => t.id === taskId);
    if (!task) return;

    // Construct detailed modal contents based on type
    const modalBody = document.getElementById('task-modal-body');
    const modalTitle = document.getElementById('task-modal-title');
    
    modalTitle.innerText = task.title;

    if (task.type === 'telegram') {
        modalBody.innerHTML = `
            <div class="task-detail-box">
                <p class="text-secondary">${task.description}</p>
                
                <div class="task-meta-list">
                    <div class="meta-row"><span class="meta-lbl">Target:</span><span class="meta-val text-neon-blue">${task.groupId}</span></div>
                    <div class="meta-row"><span class="meta-lbl">Reward:</span><span class="meta-val text-neon-green">+$${task.reward.toFixed(2)}</span></div>
                </div>

                <div class="task-guide-card">
                    <p><strong>Instructions:</strong></p>
                    <p>1. Click the button below to open the Telegram channel.</p>
                    <p>2. Click the "Join" button at the bottom of the channel.</p>
                    <p>3. Return here and click the <strong>Verify</strong> button to claim your cash.</p>
                </div>

                <button class="btn btn-primary btn-glow w-100" onclick="simulateTaskRedirect('${task.id}', '${task.url}')">
                    <i class="fa-brands fa-telegram"></i> Open Telegram Channel
                </button>
            </div>
        `;
    } else if (task.type === 'cpa') {
        modalBody.innerHTML = `
            <div class="task-detail-box">
                <p class="text-secondary">${task.description}</p>
                
                <div class="task-meta-list">
                    <div class="meta-row"><span class="meta-lbl">CPA Gateway:</span><span class="meta-val text-neon-purple">Sponsor Locker</span></div>
                    <div class="meta-row"><span class="meta-lbl">Reward:</span><span class="meta-val text-neon-green">+$${task.reward.toFixed(2)}</span></div>
                </div>

                <div class="task-guide-card">
                    <p>This is a Premium CPA human verification offer. You must navigate to the CPA verification tab to complete this step.</p>
                </div>

                <button class="btn btn-purple btn-glow w-100" onclick="closeTaskModal(); switchTab('verify');">
                    <i class="fa-solid fa-shield-halved"></i> Go to Verification Tab
                </button>
            </div>
        `;
    } else if (task.type === 'ads') {
        modalBody.innerHTML = `
            <div class="task-detail-box">
                <p class="text-secondary">${task.description}</p>
                
                <div class="task-meta-list">
                    <div class="meta-row"><span class="meta-lbl">Ad Type:</span><span class="meta-val text-neon-green">${capitalize(task.adType || 'Banner')}</span></div>
                    <div class="meta-row"><span class="meta-lbl">Reward:</span><span class="meta-val text-neon-green">+$${task.reward.toFixed(2)}</span></div>
                </div>

                <div class="task-guide-card">
                    <p><strong>Instructions:</strong></p>
                    <p>Click the button below to watch the sponsored ad popunder. Do not close the window until the timer completes.</p>
                </div>

                <button class="btn btn-green btn-glow w-100" onclick="simulateAdWatch('${task.id}')">
                    <i class="fa-solid fa-play"></i> Watch Sponsored Ad
                </button>
            </div>
        `;
    }

    // Show task modal
    document.getElementById('task-modal-overlay').classList.add('active');
}

function closeTaskModal() {
    document.getElementById('task-modal-overlay').classList.remove('active');
}

// Simulates user hitting Telegram link -> updates task database status to 'pending_verification'
async function simulateTaskRedirect(taskId, targetUrl) {
    closeTaskModal();
    showToast("Opening Telegram Group...", "info");
    
    // Simulate redirection delay, then update status
    setTimeout(async () => {
        // Simulated window.open if it wasn't a Telegram app
        window.open(targetUrl, '_blank');
        
        await window.eliteTaskAPI.startTask(taskId);
        await refreshUserData();
        renderTasksList();
        showToast("Task active! Click 'Verify' to claim coins once joined.", "info");
    }, 400);
}

// Simulates user clicking to watch ads -> processes proof
function simulateAdWatch(taskId) {
    closeTaskModal();
    showToast("Launching sponsored ad popunder...", "info");
    
    setTimeout(() => {
        // Open mock landing page
        window.open("https://google.com", "_blank");
        
        // Show simulated loading bar popup
        let timer = 3;
        const adToast = showToast(`Watching Ad. Stay on page: ${timer}s`, "info", true);
        
        const interval = setInterval(async () => {
            timer--;
            if (timer > 0) {
                updateToastMessage(adToast, `Watching Ad. Stay on page: ${timer}s`);
            } else {
                clearInterval(interval);
                removeToast(adToast);
                
                // Complete task instantly
                try {
                    const res = await window.eliteTaskAPI.startTask(taskId);
                    const claimRes = await window.eliteTaskAPI.completeTask(taskId);
                    
                    await refreshUserData();
                    updateHomeUI();
                    renderTasksList();
                    
                    showToast(`Ad task completed! +$${claimRes.earned.toFixed(2)} added to balance!`, "success");
                } catch (e) {
                    showToast(e.message, "error");
                }
            }
        }, 1000);

    }, 300);
}

// User clicked 'Verify' on a task that has been opened
async function handleTaskClaim(taskId) {
    const button = event.target;
    button.disabled = true;
    button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Checking...';

    showToast("Verifying Telegram channel membership status...", "info");

    try {
        // Complete API task calls
        const result = await window.eliteTaskAPI.completeTask(taskId);
        
        // Refresh local cache states
        await refreshUserData();
        updateHeaderUI();
        updateHomeUI();
        renderTasksList();
        
        showToast(`Verification successful! +$${result.earned.toFixed(2)} credited.`, "success");
    } catch (err) {
        showToast(err.message, "error");
        button.disabled = false;
        button.innerText = 'Verify';
    }
}


/* ==========================================================================
   HUMAN VERIFICATION / CPA LOCKER PAGE
   ========================================================================== */

function renderVerificationStatus() {
    const statusText = document.getElementById('verify-status-text');
    const spinner = document.getElementById('verify-spinner');
    const verifyBtn = document.getElementById('btn-verify-human');

    if (currentState.user.isHumanVerified) {
        statusText.innerHTML = '<strong>Status: Verified active human! VIP perks unlocked.</strong>';
        spinner.style.display = 'none';
        verifyBtn.innerText = 'Verification Locked (Completed)';
        verifyBtn.className = 'btn btn-purple w-100';
        verifyBtn.disabled = true;
    } else {
        statusText.innerText = 'Awaiting human verification task completion...';
        spinner.style.display = 'block';
        verifyBtn.innerHTML = '<i class="fa-solid fa-user-check"></i> Verify Human Now';
        verifyBtn.className = 'btn btn-purple btn-glow w-100';
        verifyBtn.disabled = false;
    }
}

// Opens the simulated CPA locker popup
function openCpaLocker() {
    if (currentState.user.isHumanVerified) {
        showToast("You are already verified!", "info");
        return;
    }
    document.getElementById('cpa-modal-overlay').classList.add('active');
}

function closeCpaLockerSim() {
    document.getElementById('cpa-modal-overlay').classList.remove('active');
}

// Simulates user completing a task inside the locker
function simulateOfferCompletion(offerId, offerTitle, rewardAmount) {
    closeCpaLockerSim();
    
    showToast(`Redirecting to locker offer: ${offerTitle}...`, "info");
    
    // Open target CPA mockup link in new window
    window.open("https://your-cpa-link.com", "_blank");

    // Start verification spinner
    const statusText = document.getElementById('verify-status-text');
    statusText.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-neon-purple"></i> Waiting for offer completion notification...`;
    
    // 3 seconds fake verification loader
    setTimeout(async () => {
        try {
            const res = await window.eliteTaskAPI.completeHumanVerification(offerTitle, rewardAmount);
            
            await refreshUserData();
            updateHeaderUI();
            updateHomeUI();
            renderVerificationStatus();
            
            showToast(`Verification success! +$${res.bonus.toFixed(2)} human check payout awarded.`, "success");
        } catch (e) {
            statusText.innerText = 'Verification failed. Try again.';
            showToast("Locker feedback timeout: Offer not finished.", "error");
        }
    }, 3500);
}


/* ==========================================================================
   WALLET PAGE & WITHDRAWAL TRANSACTIONS
   ========================================================================== */

function renderTransactions() {
    const container = document.getElementById('transaction-list-container');
    container.innerHTML = '';

    if (currentState.transactions.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-receipt text-secondary"></i>
                <p>No recent transactions. Complete tasks to earn!</p>
            </div>
        `;
        return;
    }

    currentState.transactions.forEach(tx => {
        const item = document.createElement('div');
        item.className = 'tx-item';

        const isDeposit = tx.type === 'deposit';
        const typeClass = isDeposit ? 'deposit' : 'withdraw';
        const sign = isDeposit ? '+' : '-';
        const iconClass = isDeposit ? 'tx-deposit' : 'tx-withdraw';
        const icon = isDeposit ? 'fa-solid fa-arrow-down' : 'fa-solid fa-arrow-up-from-bracket';
        
        item.innerHTML = `
            <div class="tx-icon-info">
                <div class="tx-icon ${iconClass}">
                    <i class="${icon}"></i>
                </div>
                <div class="tx-details">
                    <span class="tx-title">${tx.title}</span>
                    <span class="tx-date">${tx.date}</span>
                </div>
            </div>
            <div class="tx-status-amount">
                <span class="tx-amount ${typeClass}">${sign}$${tx.amount.toFixed(2)}</span>
                <span class="tx-status-badge ${tx.status}">${tx.status}</span>
            </div>
        `;
        container.appendChild(item);
    });
}

// Reset data helper
async function clearTransactionsData() {
    if (confirm("Reset application data to defaults? Balance and progress will be refreshed.")) {
        window.eliteTaskAPI.resetDatabase();
        await refreshUserData();
        updateHeaderUI();
        updateHomeUI();
        renderTransactions();
        showToast("Application data reset successfully.", "info");
    }
}


/* ==========================================================================
   WITHDRAWAL FORM INPUT FIELDS & SELECTION
   ========================================================================== */

function openWithdrawForm() {
    const user = currentState.user;
    
    if (user.balance < 5.00) {
        showToast("Minimum withdrawal limit is $5.00. Keep earning!", "error");
        return;
    }
    
    switchTab('withdraw-form');
    
    // Clear inputs
    document.getElementById('withdraw-amount').value = '';
    document.getElementById('withdraw-account').value = '';
}

function selectWithdrawMethod(method, element) {
    currentState.selectedWithdrawMethod = method;

    // Toggle active state in method grid
    const cards = document.querySelectorAll('.method-card');
    cards.forEach(card => card.classList.remove('active'));
    element.classList.add('active');

    // Update label descriptions
    const label = document.getElementById('lbl-withdraw-account');
    const input = document.getElementById('withdraw-account');
    const tip = document.getElementById('lbl-withdraw-tip');

    if (method === 'bkash') {
        label.innerText = 'bKash Account Number';
        input.placeholder = 'e.g. 017XXXXXXXX';
        input.type = 'text';
        tip.innerText = 'Enter personal or agent 11-digit mobile number.';
    } else if (method === 'nagad') {
        label.innerText = 'Nagad Account Number';
        input.placeholder = 'e.g. 019XXXXXXXX';
        input.type = 'text';
        tip.innerText = 'Enter personal or agent 11-digit mobile number.';
    } else if (method === 'binance') {
        label.innerText = 'Binance USDT (TRC20) Wallet Address';
        input.placeholder = 'e.g. TYxxxxxxxxxxxxxxxxxxxxxxxx';
        input.type = 'text';
        tip.innerText = 'Enter your Binance USDT address matching TRC20 network.';
    }
}

function setMaxWithdrawal() {
    const user = currentState.user;
    if (!user) return;
    document.getElementById('withdraw-amount').value = Math.floor(user.balance * 10) / 10;
}

async function handleWithdrawalSubmit(event) {
    event.preventDefault();

    const amountInput = document.getElementById('withdraw-amount');
    const accountInput = document.getElementById('withdraw-account');
    
    const amount = parseFloat(amountInput.value);
    const account = accountInput.value.trim();
    const method = currentState.selectedWithdrawMethod;

    // Validation
    if (isNaN(amount) || amount < 5.00) {
        showToast("Invalid Amount: Minimum $5.00 limit required.", "error");
        return;
    }

    if (method !== 'binance') {
        // Mobile number checks: 11 digit check
        const bdPhoneRegex = /^01[3-9]\d{8}$/;
        if (!bdPhoneRegex.test(account)) {
            showToast("Invalid mobile number. Must be 11-digit BD format.", "error");
            return;
        }
    } else {
        // Binance USDT TRC20 checks
        if (account.length < 24 || !account.startsWith('T')) {
            showToast("Invalid TRC20 address. TRC20 addresses start with T.", "error");
            return;
        }
    }

    try {
        const res = await window.eliteTaskAPI.submitWithdrawal(amount, method, account);
        
        await refreshUserData();
        updateHomeUI();
        renderTransactions();
        
        showToast(`Withdrawal of $${amount.toFixed(2)} requested successfully! Details saved.`, "success");
        
        // Return back to wallet
        switchTab('wallet');
    } catch (err) {
        showToast(err.message, "error");
    }
}


/* ==========================================================================
   REFERRALS PAGE LOGIC
   ========================================================================== */

function renderReferrals() {
    const refCount = document.getElementById('ref-count');
    const refEarn = document.getElementById('ref-earnings-display');
    const container = document.getElementById('referrals-list-container');

    if (!refCount || !refEarn || !container) return;

    refCount.innerText = currentState.referrals.length;
    
    let totalComm = 0;
    currentState.referrals.forEach(ref => totalComm += ref.commission);
    refEarn.innerText = `$${totalComm.toFixed(2)}`;

    container.innerHTML = '';

    if (currentState.referrals.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-users-slash text-secondary"></i>
                <p>No referrals yet. Share your link to start earning!</p>
            </div>
        `;
        return;
    }

    currentState.referrals.forEach(ref => {
        const item = document.createElement('div');
        item.className = 'friend-item';
        
        const avatarInitial = ref.first_name ? ref.first_name.charAt(0).toUpperCase() : 'U';
        
        item.innerHTML = `
            <div class="friend-profile">
                <div class="friend-avatar-dim">${avatarInitial}</div>
                <div class="friend-info">
                    <span class="friend-name">${ref.first_name} (@${ref.username})</span>
                </div>
            </div>
            <div class="friend-earn-details">
                <span class="friend-comm">+$${ref.commission.toFixed(2)}</span>
                <span class="friend-date">${ref.date}</span>
            </div>
        `;
        container.appendChild(item);
    });
}

function copyReferralLink() {
    const linkInput = document.getElementById('referral-link');
    
    // Copy logic
    linkInput.select();
    linkInput.setSelectionRange(0, 99999); // For mobile devices
    
    navigator.clipboard.writeText(linkInput.value)
        .then(() => {
            showToast("Referral link copied to clipboard!", "success");
        })
        .catch(err => {
            console.error("Copy failed", err);
            showToast("Clipboard copy failed. Manually highlight.", "error");
        });
}


/* ==========================================================================
   MONETIZATION ADVERTISING LOGICS & TOAST POPUPS
   ========================================================================== */

function simulateAdClick(slotType) {
    showToast(`Redirecting to sponsored promotion site...`, "info");
    
    setTimeout(() => {
        window.open("https://google.com", "_blank");
        
        // Award micro-bonus for click
        setTimeout(async () => {
            let user = JSON.parse(localStorage.getItem('et_user'));
            user.balance = parseFloat((user.balance + 0.05).toFixed(2));
            user.todayEarnings = parseFloat((user.todayEarnings + 0.05).toFixed(2));
            
            // Log transaction
            let transactions = JSON.parse(localStorage.getItem('et_transactions')) || [];
            transactions.unshift({
                id: `ad_${Date.now()}`,
                title: "Sponsored Social Bar Click Bonus",
                amount: 0.05,
                type: "deposit",
                status: "approved",
                date: window.eliteTaskAPI.formatDate(new Date())
            });
            
            localStorage.setItem('et_user', JSON.stringify(user));
            localStorage.setItem('et_transactions', JSON.stringify(transactions));
            
            await refreshUserData();
            updateHomeUI();
            
            showToast("Sponsored click credited! +$0.05 added to balance.", "success");
        }, 1200);

    }, 300);
}

// Fullscreen Popunder simulated ad overlay
function triggerPopunderAd() {
    // Dynamically insert ad overlay element in body
    const popunder = document.createElement('div');
    popunder.className = 'modal-overlay active';
    popunder.style.zIndex = 1000; // Over top header/navigation
    
    popunder.innerHTML = `
        <div class="modal-card" style="align-items: center; justify-content: center; gap: 1rem; border-radius: 20px; max-height: 400px; width: 90%; margin: auto; padding: 2rem; border: 1px solid rgba(0, 240, 255, 0.25);">
            <div class="verify-icon-glow">
                <i class="fa-solid fa-rectangle-ad text-neon-green pulsing"></i>
            </div>
            <h3 style="text-align: center;">Partner Sponsored Ad</h3>
            <p style="font-size: 0.75rem; text-align: center; color: var(--text-secondary); line-height: 1.4;">This ad supports our free payout network. Close after the timer ends.</p>
            
            <div style="font-size: 1.15rem; font-weight: 700; margin: 0.5rem 0;" id="popunder-timer">3 seconds remaining</div>
            
            <button class="btn btn-green w-100" id="btn-popunder-close" disabled style="opacity: 0.5;">
                Please Wait...
            </button>
        </div>
    `;

    document.body.appendChild(popunder);

    let timer = 3;
    const interval = setInterval(() => {
        timer--;
        const label = document.getElementById('popunder-timer');
        if (label) {
            if (timer > 0) {
                label.innerText = `${timer} seconds remaining`;
            } else {
                clearInterval(interval);
                label.innerHTML = '<span class="text-neon-green">Ad ready to skip!</span>';
                
                const closeBtn = document.getElementById('btn-popunder-close');
                if (closeBtn) {
                    closeBtn.disabled = false;
                    closeBtn.style.opacity = 1;
                    closeBtn.innerText = 'Continue to Elite Task';
                    closeBtn.onclick = () => {
                        popunder.remove();
                        showToast("Interstitial skip reward +$0.02 credited!", "success");
                        awardInterstitialBonus();
                    };
                }
            }
        }
    }, 1000);
}

// Mini award for watching popunder
async function awardInterstitialBonus() {
    let user = JSON.parse(localStorage.getItem('et_user'));
    user.balance = parseFloat((user.balance + 0.02).toFixed(2));
    user.todayEarnings = parseFloat((user.todayEarnings + 0.02).toFixed(2));
    
    localStorage.setItem('et_user', JSON.stringify(user));
    await refreshUserData();
    updateHomeUI();
}


/* ==========================================================================
   TOAST NOTIFICATION ENGINE
   ========================================================================== */

function showToast(message, type = 'info', persist = false) {
    const container = document.getElementById('toast-container');
    if (!container) return null;

    const toast = document.createElement('div');
    const toastId = `toast_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    toast.id = toastId;
    toast.className = `toast toast-${type}`;

    let icon = 'fa-solid fa-circle-info';
    if (type === 'success') icon = 'fa-solid fa-circle-check';
    if (type === 'error') icon = 'fa-solid fa-triangle-exclamation';

    toast.innerHTML = `
        <i class="${icon} toast-icon"></i>
        <span class="toast-message">${message}</span>
    `;

    container.appendChild(toast);

    if (!persist) {
        setTimeout(() => {
            toast.style.animation = 'toast-in 0.35s reverse forwards';
            setTimeout(() => {
                toast.remove();
            }, 350);
        }, 3000);
    }

    return toastId;
}

function updateToastMessage(toastId, message) {
    const toast = document.getElementById(toastId);
    if (toast) {
        const msgEl = toast.querySelector('.toast-message');
        if (msgEl) msgEl.innerText = message;
    }
}

function removeToast(toastId) {
    const toast = document.getElementById(toastId);
    if (toast) {
        toast.style.animation = 'toast-in 0.35s reverse forwards';
        setTimeout(() => {
            toast.remove();
        }, 350);
    }
}


/* ==========================================================================
   HELPER UTILITIES
   ========================================================================== */

// Capitalize first char
function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// Animate numbers counting up/down smoothly
function animateValue(id, start, end, duration) {
    const obj = document.getElementById(id);
    if (!obj) return;
    
    if (start === end) {
        obj.innerText = end.toFixed(2);
        return;
    }
    
    const range = end - start;
    let current = start;
    const increment = range / (duration / 16); // ~60fps
    const step = () => {
        current += increment;
        if ((range > 0 && current >= end) || (range < 0 && current <= end)) {
            obj.innerText = end.toFixed(2);
        } else {
            obj.innerText = current.toFixed(2);
            requestAnimationFrame(step);
        }
    };
    requestAnimationFrame(step);
}
