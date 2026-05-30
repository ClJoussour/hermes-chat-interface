// Elements
const sidebar = document.getElementById('sidebar');
const toggleSidebarBtn = document.getElementById('toggle-sidebar-btn');
const newChatBtn = document.getElementById('new-chat-btn');
const sessionsList = document.getElementById('sessions-list');
const openSettingsBtn = document.getElementById('open-settings-btn');
const closeSettingsBtn = document.getElementById('close-settings-btn');
const settingsModal = document.getElementById('settings-modal');
const saveSettingsBtn = document.getElementById('save-settings-btn');
const settingApiKeyInput = document.getElementById('setting-api-key');
const settingModelSelect = document.getElementById('setting-model');
const activeModelBadge = document.getElementById('active-model-badge');
const clearChatBtn = document.getElementById('clear-chat-btn');
const currentChatTitle = document.getElementById('current-chat-title');
const messagesContainer = document.getElementById('messages-container');
const welcomeScreen = document.getElementById('welcome-screen');
const chatForm = document.getElementById('chat-form');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');

// State
let sessions = [];
let currentSessionId = null;
let apiKey = '';
let activeModel = '';

// Helper to update session context capacity and token stats in UI
function updateSessionStats(session) {
    const activeMsgsCountEl = document.getElementById('active-messages-count');
    const activeTokensCountEl = document.getElementById('active-tokens-count');
    if (!activeMsgsCountEl || !activeTokensCountEl) return;
    
    if (!session) {
        activeMsgsCountEl.textContent = '0 / 12 رسالة';
        activeTokensCountEl.textContent = '0 توكن';
        return;
    }
    
    // Calculate active messages in the context window (limit to 12)
    const activeMsgCount = Math.min(session.messages.length, 12);
    activeMsgsCountEl.textContent = `${activeMsgCount} / 12 رسالة`;
    if (session.messages.length > 12) {
        activeMsgsCountEl.style.color = '#ffb300';
        activeMsgsCountEl.title = 'بدأت الذاكرة الدوارة بالعمل؛ سيتم استثناء الرسائل الأقدم من سياق المحادثة.';
    } else {
        activeMsgsCountEl.style.color = '';
        activeMsgsCountEl.title = '';
    }
    
    // Calculate tokens from the last model response
    let lastResponseTokens = 0;
    for (let i = session.messages.length - 1; i >= 0; i--) {
        if (session.messages[i].role === 'model' && session.messages[i].tokens) {
            lastResponseTokens = session.messages[i].tokens.totalTokenCount || 0;
            break;
        }
    }
    activeTokensCountEl.textContent = `${lastResponseTokens.toLocaleString('ar-EG')} توكن`;
}

// Initialize configuration
function initConfig() {
    // Check local storage for api key, then fallback to config.js
    apiKey = localStorage.getItem('gemini_api_key') || (typeof GEMINI_API_KEY !== 'undefined' ? GEMINI_API_KEY : '');
    activeModel = localStorage.getItem('gemini_model') || (typeof DEFAULT_MODEL !== 'undefined' ? DEFAULT_MODEL : 'gemini-2.5-flash');
    
    // Set fields in settings modal
    settingApiKeyInput.value = apiKey;
    settingModelSelect.value = activeModel;
    
    // Update badge
    updateModelBadge(activeModel);
}

function updateModelBadge(model) {
    let displayName = 'Gemini 2.5 Flash';
    if (model === 'gemini-2.5-pro') displayName = 'Gemini 2.5 Pro';
    if (model === 'gemini-1.5-flash') displayName = 'Gemini 1.5 Flash';
    if (model === 'gemini-1.5-pro') displayName = 'Gemini 1.5 Pro';
    activeModelBadge.textContent = displayName;
}

// Load sessions from local storage
function loadSessions() {
    const saved = localStorage.getItem('hermes_sessions');
    if (saved) {
        try {
            sessions = JSON.parse(saved);
        } catch (e) {
            console.error('Error parsing sessions', e);
            sessions = [];
        }
    }
    
    renderSessionsList();
    
    if (sessions.length > 0) {
        // Load the last session or create new
        selectSession(sessions[0].id);
    } else {
        createNewSession();
    }
}

// Save sessions to local storage
function saveSessionsToStorage() {
    localStorage.setItem('hermes_sessions', JSON.stringify(sessions));
}

// Render the sidebar session items
function renderSessionsList() {
    sessionsList.innerHTML = '';
    sessions.forEach(session => {
        const item = document.createElement('div');
        item.className = `session-item ${session.id === currentSessionId ? 'active' : ''}`;
        item.onclick = () => selectSession(session.id);
        
        const titleSpan = document.createElement('span');
        titleSpan.className = 'session-title';
        titleSpan.textContent = session.title || 'محادثة فارغة';
        
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'delete-session-btn';
        deleteBtn.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
        deleteBtn.title = 'حذف المحادثة';
        deleteBtn.onclick = (e) => {
            e.stopPropagation();
            deleteSession(session.id);
        };
        
        item.appendChild(titleSpan);
        item.appendChild(deleteBtn);
        sessionsList.appendChild(item);
    });
}

// Select a session to view
function selectSession(id) {
    currentSessionId = id;
    renderSessionsList();
    
    const session = sessions.find(s => s.id === id);
    if (!session) return;
    
    // Update headers
    currentChatTitle.textContent = session.title || 'محادثة جديدة';
    
    // Clear chat display
    messagesContainer.innerHTML = '';
    
    if (session.messages.length === 0) {
        // Show welcome screen
        messagesContainer.appendChild(welcomeScreen);
        welcomeScreen.style.display = 'flex';
    } else {
        welcomeScreen.style.display = 'none';
        session.messages.forEach(msg => {
            appendMessageToUI(msg.role, msg.content, msg.timestamp, msg.tokens);
        });
    }
    
    // Update active model for this session if saved
    if (session.model) {
        activeModel = session.model;
        settingModelSelect.value = activeModel;
        updateModelBadge(activeModel);
    }
    
    scrollToBottom();
    updateSessionStats(session);
}

// Create a new session
function createNewSession() {
    const id = 'session_' + Date.now();
    const newSession = {
        id: id,
        title: 'محادثة جديدة',
        messages: [],
        model: activeModel,
        createdAt: new Date().toISOString()
    };
    
    sessions.unshift(newSession);
    saveSessionsToStorage();
    selectSession(id);
}

// Delete a session
function deleteSession(id) {
    if (confirm('هل أنت متأكد من رغبتك في حذف هذه المحادثة؟')) {
        const index = sessions.findIndex(s => s.id === id);
        if (index > -1) {
            sessions.splice(index, 1);
            saveSessionsToStorage();
            
            if (currentSessionId === id) {
                if (sessions.length > 0) {
                    selectSession(sessions[0].id);
                } else {
                    createNewSession();
                }
            } else {
                renderSessionsList();
            }
        }
    }
}

// Clear current session messages
function clearCurrentSession() {
    if (confirm('هل تريد مسح جميع الرسائل في هذه المحادثة؟')) {
        const session = sessions.find(s => s.id === currentSessionId);
        if (session) {
            session.messages = [];
            session.title = 'محادثة جديدة';
            saveSessionsToStorage();
            selectSession(currentSessionId);
        }
    }
}

// Append message block to the Chat UI
function appendMessageToUI(role, content, timestamp, tokens) {
    // Hide welcome screen if it's there
    welcomeScreen.style.display = 'none';
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role === 'user' ? 'user' : 'ai'}`;
    
    const bubbleDiv = document.createElement('div');
    bubbleDiv.className = 'message-bubble';
    
    // Render Markdown using marked.js
    // Set options for marked to render breaks correctly and securely
    marked.setOptions({
        breaks: true,
        gfm: true
    });
    bubbleDiv.innerHTML = marked.parse(content || '');
    
    // Style code blocks copy buttons or directional elements
    bubbleDiv.querySelectorAll('pre').forEach(pre => {
        // Add copy button code if desired
        const copyBtn = document.createElement('button');
        copyBtn.className = 'copy-code-btn';
        copyBtn.innerHTML = '<i class="fa-regular fa-copy"></i> نسخ';
        copyBtn.onclick = () => {
            const code = pre.querySelector('code').innerText;
            navigator.clipboard.writeText(code).then(() => {
                copyBtn.innerHTML = '<i class="fa-solid fa-check"></i> تم النسخ!';
                setTimeout(() => {
                    copyBtn.innerHTML = '<i class="fa-regular fa-copy"></i> نسخ';
                }, 2000);
            });
        };
        pre.style.position = 'relative';
        pre.appendChild(copyBtn);
    });
    
    const metaWrapper = document.createElement('div');
    metaWrapper.className = 'message-meta-wrapper';
    
    const timeDiv = document.createElement('div');
    timeDiv.className = 'message-time';
    
    const date = timestamp ? new Date(timestamp) : new Date();
    timeDiv.textContent = date.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    
    metaWrapper.appendChild(timeDiv);
    
    if (tokens) {
        const tokensBadge = document.createElement('span');
        tokensBadge.className = 'token-info-badge';
        tokensBadge.innerHTML = `<i class="fa-solid fa-calculator"></i> ${tokens.totalTokenCount} tokens (In: ${tokens.promptTokenCount} | Out: ${tokens.candidatesTokenCount})`;
        tokensBadge.title = `إحصائيات التوكنز: المدخلات ${tokens.promptTokenCount}، المخرجات ${tokens.candidatesTokenCount}، الإجمالي ${tokens.totalTokenCount}`;
        metaWrapper.appendChild(tokensBadge);
    }
    
    messageDiv.appendChild(bubbleDiv);
    messageDiv.appendChild(metaWrapper);
    messagesContainer.appendChild(messageDiv);
    
    scrollToBottom();
}

// Scroll messages container to bottom
function scrollToBottom() {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Add typing indicator
function showTypingIndicator() {
    const indicator = document.createElement('div');
    indicator.className = 'message ai typing-indicator-wrapper';
    indicator.id = 'typing-indicator';
    
    indicator.innerHTML = `
        <div class="message-bubble">
            <div class="typing-indicator">
                <span class="typing-dot"></span>
                <span class="typing-dot"></span>
                <span class="typing-dot"></span>
            </div>
        </div>
    `;
    messagesContainer.appendChild(indicator);
    scrollToBottom();
}

// Remove typing indicator
function removeTypingIndicator() {
    const indicator = document.getElementById('typing-indicator');
    if (indicator) {
        indicator.remove();
    }
}

// Call Gemini API
async function sendMessageToGemini(sessionMessages) {
    if (!apiKey) {
        throw new Error('مفتاح API الخاص بـ Gemini غير متوفر. يرجى تهيئته من الإعدادات.');
    }
    
    // Format messages for Gemini API
    // Gemini roles: "user" and "model"
    const contents = sessionMessages.map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }]
    }));
    
    // Optional System Instruction to align response style and Arabic support
    const systemInstruction = {
        parts: [{
            text: "أنت Hermes، مساعد ذكي ومحترف. تجيب باللغة العربية بأسلوب راقٍ ومفهوم، وتدعم تنسيق الكود والرموز التعبيرية بشكل ممتاز. احرص على تنسيق المخرجات بالماركداون بشكل واضح وجميل."
        }]
    };
    
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${activeModel}:generateContent?key=${apiKey}`;
    
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            contents: contents,
            systemInstruction: systemInstruction,
            generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 2048
            }
        })
    });
    
    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const errMsg = errData.error?.message || response.statusText;
        throw new Error(`خطأ في طلب API: ${errMsg}`);
    }
    
    const data = await response.json();
    console.log("Gemini API Response:", data);
    
    if (data.candidates && 
        data.candidates[0] && 
        data.candidates[0].content && 
        data.candidates[0].content.parts && 
        data.candidates[0].content.parts[0]) {
        
        const text = data.candidates[0].content.parts[0].text;
        if (text !== undefined && text !== null) {
            return { text: text, tokens: data.usageMetadata || null };
        }
    }
    
    // Check for explicit error block inside a 200 OK response
    if (data.error) {
        throw new Error(data.error.message || JSON.stringify(data.error));
    }
    
    // Check for safety or other block reasons
    if (data.candidates && data.candidates[0]) {
        const candidate = data.candidates[0];
        if (candidate.finishReason && candidate.finishReason !== 'STOP') {
            if (candidate.finishReason === 'SAFETY') {
                throw new Error('تم حجب الإجابة بواسطة فلاتر الأمان الخاصة بـ Gemini.');
            } else if (candidate.finishReason === 'RECITATION') {
                throw new Error('تم حجب الإجابة بسبب تكرار نصوص محمية بحقوق الطبع والنشر.');
            } else {
                throw new Error(`تم إنهاء توليد الإجابة لسبب: ${candidate.finishReason}`);
            }
        }
    }
    
    throw new Error('لم يرجع النموذج أي استجابة صالحة (تنسيق استجابة غير متوقع).');
}

// Handle Form Submission
async function handleFormSubmit(e) {
    if (e) e.preventDefault();
    
    const text = userInput.value.trim();
    if (!text) return;
    
    // Clear textarea
    userInput.value = '';
    userInput.style.height = 'auto';
    
    // Disable inputs
    userInput.disabled = true;
    sendBtn.disabled = true;
    
    const timestamp = new Date().toISOString();
    
    // Add to current session state
    const session = sessions.find(s => s.id === currentSessionId);
    if (!session) return;
    
    session.messages.push({
        role: 'user',
        content: text,
        timestamp: timestamp
    });
    
    // Update session title if it was default
    if (session.title === 'محادثة جديدة' || session.messages.length === 1) {
        // Use first 30 chars of message as title
        session.title = text.length > 25 ? text.substring(0, 25) + '...' : text;
        currentChatTitle.textContent = session.title;
        renderSessionsList();
    }
    
    // Append user message to UI
    appendMessageToUI('user', text, timestamp);
    
    // Show loading
    showTypingIndicator();
    
    // Update stats bar when user sends message
    updateSessionStats(session);
    
    try {
        // Send messages history (last 12 messages for context window size)
        const recentMessages = session.messages.slice(-12);
        const result = await sendMessageToGemini(recentMessages);
        const aiResponseText = result.text;
        const usageTokens = result.tokens;
        
        const aiTimestamp = new Date().toISOString();
        
        // Add response to session state
        session.messages.push({
            role: 'model',
            content: aiResponseText,
            timestamp: aiTimestamp,
            tokens: usageTokens
        });
        
        saveSessionsToStorage();
        
        // Remove loading & Append AI response to UI
        removeTypingIndicator();
        appendMessageToUI('model', aiResponseText, aiTimestamp, usageTokens);
        
        // Update stats bar after AI responds
        updateSessionStats(session);
        
    } catch (error) {
        console.error(error);
        removeTypingIndicator();
        appendMessageToUI('model', `⚠️ **عذراً، حدث خطأ أثناء الاتصال بالنموذج:**\n\n${error.message}\n\nيرجى التأكد من مفتاح API وإعدادات الاتصال.`, new Date().toISOString());
    } finally {
        // Re-enable inputs
        userInput.disabled = false;
        sendBtn.disabled = false;
        userInput.focus();
    }
}

// Auto-expand textarea
userInput.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = (this.scrollHeight) + 'px';
});

// Enter key submit handling (Shift+Enter for newline)
userInput.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        chatForm.requestSubmit();
    }
});

// Suggestion click utility
window.useSuggestion = function(element) {
    const suggestionText = element.querySelector('p').textContent.replace(/"/g, '');
    userInput.value = suggestionText;
    userInput.style.height = 'auto';
    userInput.style.height = (userInput.scrollHeight) + 'px';
    userInput.focus();
};

// Toggle Sidebar for mobile view
toggleSidebarBtn.addEventListener('click', () => {
    sidebar.classList.toggle('active');
});

// Sidebar click out handling (for mobile toggle)
document.addEventListener('click', (e) => {
    if (window.innerWidth <= 768) {
        if (!sidebar.contains(e.target) && !toggleSidebarBtn.contains(e.target)) {
            sidebar.classList.remove('active');
        }
    }
});

// Modal Events
openSettingsBtn.addEventListener('click', () => {
    settingApiKeyInput.value = apiKey;
    settingModelSelect.value = activeModel;
    settingsModal.classList.add('active');
});

closeSettingsBtn.addEventListener('click', () => {
    settingsModal.classList.remove('active');
});

settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) {
        settingsModal.classList.remove('active');
    }
});

saveSettingsBtn.addEventListener('click', () => {
    const newKey = settingApiKeyInput.value.trim();
    const newModel = settingModelSelect.value;
    
    apiKey = newKey;
    activeModel = newModel;
    
    localStorage.setItem('gemini_api_key', apiKey);
    localStorage.setItem('gemini_model', activeModel);
    
    // Update badge in UI
    updateModelBadge(activeModel);
    
    // Update current session's model
    const session = sessions.find(s => s.id === currentSessionId);
    if (session) {
        session.model = activeModel;
        saveSessionsToStorage();
    }
    
    settingsModal.classList.remove('active');
    
    alert('تم حفظ الإعدادات بنجاح!');
});

// Session control buttons
newChatBtn.addEventListener('click', createNewSession);
clearChatBtn.addEventListener('click', clearCurrentSession);
chatForm.addEventListener('submit', handleFormSubmit);

// Init
initConfig();
loadSessions();
