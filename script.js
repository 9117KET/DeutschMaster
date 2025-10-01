/**
 * German Practice Bot - JavaScript Application
 *
 * This file contains the core functionality for the German language learning application.
 * It handles speech recognition, conversation management, pronunciation analysis,
 * grammar checking, and gamification features.
 *
 * Key Features:
 * - Real-time speech recognition using Web Speech API
 * - Interactive conversation practice with AI responses
 * - Pronunciation training with feedback
 * - Grammar exercises and corrections
 * - Progress tracking and gamification
 * - Achievement system
 *
 * Architecture:
 * - Event-driven design with modular functions
 * - State management for different practice modes
 * - Integration with browser APIs for speech processing
 * - Local storage for progress persistence
 */

// Global application state
const AppState = {
  currentMode: null,
  isListening: false,
  recognition: null,
  currentLevel: 1,
  currentXP: 0,
  streak: 0,
  achievements: [],
  conversationHistory: [],
  pronunciationWords: [
    { word: "Hallo", meaning: "Hello", difficulty: 1 },
    { word: "Danke", meaning: "Thank you", difficulty: 1 },
    { word: "Bitte", meaning: "Please/You're welcome", difficulty: 1 },
    { word: "Entschuldigung", meaning: "Excuse me/Sorry", difficulty: 2 },
    { word: "Guten Tag", meaning: "Good day", difficulty: 2 },
    { word: "Auf Wiedersehen", meaning: "Goodbye", difficulty: 2 },
    { word: "Wie geht es dir?", meaning: "How are you?", difficulty: 3 },
    {
      word: "Ich verstehe nicht",
      meaning: "I don't understand",
      difficulty: 3,
    },
    {
      word: "Können Sie das wiederholen?",
      meaning: "Can you repeat that?",
      difficulty: 4,
    },
    {
      word: "Sprechen Sie Englisch?",
      meaning: "Do you speak English?",
      difficulty: 4,
    },
  ],
  currentWordIndex: 0,
  grammarExercises: [
    {
      question: "Ich gehe zu ___ Schule.",
      options: ["der", "die", "das"],
      correct: "der",
      explanation:
        "Schule is feminine (die Schule), but with 'zu' we use 'der' (dative case)",
    },
    {
      question: "Das ist ___ Buch.",
      options: ["der", "die", "das"],
      correct: "das",
      explanation: "Buch is neuter, so we use 'das'",
    },
    {
      question: "Ich sehe ___ Frau.",
      options: ["der", "die", "das"],
      correct: "die",
      explanation: "Frau is feminine, so we use 'die'",
    },
  ],
  currentGrammarIndex: 0,
};

// Initialize the application when the page loads
document.addEventListener("DOMContentLoaded", function () {
  initializeApp();
  loadUserProgress();
  setupEventListeners();
  initializeSpeechRecognition();
});

/**
 * Initialize the application with default settings
 * Sets up the initial UI state and loads user data
 */
function initializeApp() {
  console.log("Initializing DeutschMaster...");

  // Initialize UI elements
  updateProgressDisplay();
  updateAchievements();

  // Set initial mode selection visibility
  document.getElementById("modeSelection").style.display = "block";
  document.getElementById("practiceInterface").style.display = "none";

  // Initialize conversation with a greeting
  addBotMessage(
    "Hallo! Willkommen bei DeutschMaster! Wie kann ich dir heute helfen, Deutsch zu meistern? (Hello! Welcome to DeutschMaster! How can I help you master German today?)"
  );
}

/**
 * Set up all event listeners for user interactions
 * Handles clicks, speech recognition, and form submissions
 */
function setupEventListeners() {
  // Mode selection
  document.querySelectorAll(".mode-card").forEach((card) => {
    card.addEventListener("click", function () {
      const mode = this.dataset.mode;
      startPracticeMode(mode);
    });
  });

  // Back button
  document.getElementById("backButton").addEventListener("click", function () {
    showModeSelection();
  });

  // Conversation mode controls
  const micButton = document.getElementById("micButton");
  const sendButton = document.getElementById("sendButton");
  const textInput = document.getElementById("textInput");

  micButton.addEventListener("mousedown", startListening);
  micButton.addEventListener("mouseup", stopListening);
  micButton.addEventListener("mouseleave", stopListening);

  sendButton.addEventListener("click", sendTextMessage);
  textInput.addEventListener("keypress", function (e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendTextMessage();
    }
  });

  // Pronunciation mode controls
  const practiceMicButton = document.getElementById("practiceMicButton");
  const playPronunciation = document.getElementById("playPronunciation");
  const prevWord = document.getElementById("prevWord");
  const nextWord = document.getElementById("nextWord");

  practiceMicButton.addEventListener("click", practicePronunciation);
  playPronunciation.addEventListener("click", playNativePronunciation);
  prevWord.addEventListener("click", previousWord);
  nextWord.addEventListener("click", nextWord);

  // Grammar mode controls
  const checkAnswer = document.getElementById("checkAnswer");
  checkAnswer.addEventListener("click", checkGrammarAnswer);
}

/**
 * Initialize speech recognition using the Web Speech API
 * Sets up the recognition object with German language support
 */
function initializeSpeechRecognition() {
  if ("webkitSpeechRecognition" in window || "SpeechRecognition" in window) {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    AppState.recognition = new SpeechRecognition();

    // Configure recognition settings
    AppState.recognition.continuous = false;
    AppState.recognition.interimResults = false;
    AppState.recognition.lang = "de-DE"; // German language
    AppState.recognition.maxAlternatives = 1;

    // Handle recognition results
    AppState.recognition.onresult = function (event) {
      const transcript = event.results[0][0].transcript;
      const confidence = event.results[0][0].confidence;

      console.log("Speech recognized:", transcript, "Confidence:", confidence);

      if (AppState.currentMode === "conversation") {
        handleConversationSpeech(transcript, confidence);
      } else if (AppState.currentMode === "pronunciation") {
        handlePronunciationSpeech(transcript, confidence);
      }
    };

    // Handle recognition errors
    AppState.recognition.onerror = function (event) {
      console.error("Speech recognition error:", event.error);
      updateSpeechStatus("Error: " + event.error);
      AppState.isListening = false;
      updateMicButton();
    };

    // Handle recognition end
    AppState.recognition.onend = function () {
      AppState.isListening = false;
      updateMicButton();
      updateSpeechStatus("Ready to listen...");
    };

    console.log("Speech recognition initialized successfully");
  } else {
    console.warn("Speech recognition not supported in this browser");
    updateSpeechStatus("Speech recognition not supported");
  }
}

/**
 * Start listening for speech input
 * Activates the microphone and begins speech recognition
 */
function startListening() {
  if (!AppState.recognition) {
    updateSpeechStatus("Speech recognition not available");
    return;
  }

  if (AppState.isListening) return;

  try {
    AppState.isListening = true;
    AppState.recognition.start();
    updateMicButton();
    updateSpeechStatus("Listening... Speak now!");
    console.log("Started listening for speech input");
  } catch (error) {
    console.error("Error starting speech recognition:", error);
    AppState.isListening = false;
    updateMicButton();
    updateSpeechStatus("Error starting speech recognition");
  }
}

/**
 * Stop listening for speech input
 * Deactivates the microphone and stops speech recognition
 */
function stopListening() {
  if (!AppState.isListening) return;

  AppState.isListening = false;
  if (AppState.recognition) {
    AppState.recognition.stop();
  }
  updateMicButton();
  updateSpeechStatus("Processing...");
}

/**
 * Update the microphone button appearance based on listening state
 * Provides visual feedback for the user
 */
function updateMicButton() {
  const micButton = document.getElementById("micButton");
  const micText = micButton.querySelector(".mic-text");

  if (AppState.isListening) {
    micButton.classList.add("listening");
    micText.textContent = "Listening...";
  } else {
    micButton.classList.remove("listening");
    micText.textContent = "Hold to Speak";
  }
}

/**
 * Update the speech status display
 * Shows current state of speech recognition to the user
 */
function updateSpeechStatus(message) {
  const statusElement = document.getElementById("speechStatus");
  statusElement.textContent = message;
}

/**
 * Start a specific practice mode
 * Switches the UI to the selected practice mode
 */
function startPracticeMode(mode) {
  AppState.currentMode = mode;

  // Hide mode selection and show practice interface
  document.getElementById("modeSelection").style.display = "none";
  document.getElementById("practiceInterface").style.display = "block";

  // Update practice title
  const titles = {
    conversation: "Conversation Practice",
    pronunciation: "Pronunciation Training",
    grammar: "Grammar Check",
  };
  document.getElementById("practiceTitle").textContent = titles[mode];

  // Show appropriate mode content
  hideAllModes();
  document.getElementById(mode + "Mode").style.display = "block";

  // Initialize mode-specific content
  if (mode === "pronunciation") {
    loadCurrentWord();
  } else if (mode === "grammar") {
    loadCurrentGrammarExercise();
  }

  console.log("Started practice mode:", mode);
}

/**
 * Show the mode selection screen
 * Returns to the main menu
 */
function showModeSelection() {
  AppState.currentMode = null;
  document.getElementById("modeSelection").style.display = "block";
  document.getElementById("practiceInterface").style.display = "none";
  hideAllModes();
}

/**
 * Hide all practice mode content
 * Utility function to clean up the UI
 */
function hideAllModes() {
  document.getElementById("conversationMode").style.display = "none";
  document.getElementById("pronunciationMode").style.display = "none";
  document.getElementById("grammarMode").style.display = "none";
}

/**
 * Handle speech input in conversation mode
 * Processes spoken German and provides feedback
 */
function handleConversationSpeech(transcript, confidence) {
  console.log("Conversation speech:", transcript, "Confidence:", confidence);

  // Add user message to conversation
  addUserMessage(transcript);

  // Analyze the speech
  const analysis = analyzeGermanSpeech(transcript, confidence);

  // Generate AI response
  const response = generateConversationResponse(transcript, analysis);

  // Add bot response
  setTimeout(() => {
    addBotMessage(response);
  }, 1000);

  // Update progress
  updateProgressFromSpeech(analysis);

  // Update feedback
  updateFeedbackPanel(analysis);
}

/**
 * Handle speech input in pronunciation mode
 * Analyzes pronunciation accuracy and provides feedback
 */
function handlePronunciationSpeech(transcript, confidence) {
  const currentWord = AppState.pronunciationWords[AppState.currentWordIndex];
  const analysis = analyzePronunciation(transcript, currentWord.word);

  const feedbackElement = document.getElementById("pronunciationFeedback");

  if (analysis.isCorrect) {
    feedbackElement.textContent = `Excellent! Perfect pronunciation of "${currentWord.word}"`;
    feedbackElement.className = "pronunciation-feedback success";

    // Award XP
    awardXP(10);

    // Auto-advance to next word after delay
    setTimeout(() => {
      nextWord();
    }, 2000);
  } else {
    feedbackElement.textContent = `Try again. You said "${transcript}" but the word is "${currentWord.word}"`;
    feedbackElement.className = "pronunciation-feedback error";
  }

  updateProgressDisplay();
}

/**
 * Send a text message in conversation mode
 * Handles typed input and generates responses
 */
function sendTextMessage() {
  const textInput = document.getElementById("textInput");
  const message = textInput.value.trim();

  if (!message) return;

  // Add user message
  addUserMessage(message);

  // Analyze the text
  const analysis = analyzeGermanText(message);

  // Generate AI response
  const response = generateConversationResponse(message, analysis);

  // Add bot response
  setTimeout(() => {
    addBotMessage(response);
  }, 1000);

  // Clear input
  textInput.value = "";

  // Update progress
  updateProgressFromText(analysis);
  updateFeedbackPanel(analysis);
}

/**
 * Add a user message to the conversation
 * Displays the user's input in the chat interface
 */
function addUserMessage(message) {
  const messagesContainer = document.getElementById("messagesContainer");
  const messageElement = document.createElement("div");
  messageElement.className = "message user-message";
  messageElement.innerHTML = `
        <div class="message-content">${message}</div>
        <div class="message-time">Just now</div>
    `;
  messagesContainer.appendChild(messageElement);
  messagesContainer.scrollTop = messagesContainer.scrollHeight;

  // Store in conversation history
  AppState.conversationHistory.push({
    type: "user",
    message: message,
    timestamp: new Date(),
  });
}

/**
 * Add a bot message to the conversation
 * Displays the AI's response in the chat interface
 */
function addBotMessage(message) {
  const messagesContainer = document.getElementById("messagesContainer");
  const messageElement = document.createElement("div");
  messageElement.className = "message bot-message";
  messageElement.innerHTML = `
        <div class="message-content">${message}</div>
        <div class="message-time">Just now</div>
    `;
  messagesContainer.appendChild(messageElement);
  messagesContainer.scrollTop = messagesContainer.scrollHeight;

  // Store in conversation history
  AppState.conversationHistory.push({
    type: "bot",
    message: message,
    timestamp: new Date(),
  });
}

/**
 * Analyze German speech input
 * Provides feedback on pronunciation, grammar, and fluency
 */
function analyzeGermanSpeech(transcript, confidence) {
  const analysis = {
    transcript: transcript,
    confidence: confidence,
    pronunciationScore: Math.round(confidence * 100),
    grammarScore: analyzeGrammar(transcript),
    fluencyScore: analyzeFluency(transcript),
    suggestions: [],
  };

  // Add suggestions based on analysis
  if (confidence < 0.7) {
    analysis.suggestions.push("Try speaking more clearly and slowly");
  }

  if (analysis.grammarScore < 70) {
    analysis.suggestions.push("Check your German grammar");
  }

  return analysis;
}

/**
 * Analyze German text input
 * Provides feedback on grammar and vocabulary
 */
function analyzeGermanText(text) {
  const analysis = {
    text: text,
    pronunciationScore: null,
    grammarScore: analyzeGrammar(text),
    fluencyScore: analyzeFluency(text),
    suggestions: [],
  };

  // Add suggestions based on analysis
  if (analysis.grammarScore < 70) {
    analysis.suggestions.push("Check your German grammar");
  }

  return analysis;
}

/**
 * Analyze grammar in German text
 * Simple grammar checking algorithm
 */
function analyzeGrammar(text) {
  let score = 80; // Base score

  // Check for common German grammar patterns
  const commonMistakes = [
    { pattern: /ich bin (der|die|das)/i, penalty: -10 },
    { pattern: /ich habe (der|die|das)/i, penalty: -10 },
    { pattern: /ich gehe zu (der|die|das)/i, penalty: -5 },
  ];

  commonMistakes.forEach((mistake) => {
    if (mistake.pattern.test(text)) {
      score += mistake.penalty;
    }
  });

  return Math.max(0, Math.min(100, score));
}

/**
 * Analyze fluency in German text
 * Evaluates naturalness and flow
 */
function analyzeFluency(text) {
  let score = 75; // Base score

  // Check for German-specific fluency indicators
  const fluencyIndicators = [
    { pattern: /\b(und|oder|aber|denn)\b/i, bonus: 5 },
    { pattern: /\b(ich|du|er|sie|es|wir|ihr|sie)\b/i, bonus: 3 },
    { pattern: /\b(haben|sein|werden)\b/i, bonus: 3 },
  ];

  fluencyIndicators.forEach((indicator) => {
    if (indicator.pattern.test(text)) {
      score += indicator.bonus;
    }
  });

  return Math.min(100, score);
}

/**
 * Analyze pronunciation accuracy
 * Compares spoken word with target word
 */
function analyzePronunciation(spoken, target) {
  // Simple pronunciation analysis
  const spokenLower = spoken.toLowerCase().trim();
  const targetLower = target.toLowerCase().trim();

  // Exact match
  if (spokenLower === targetLower) {
    return { isCorrect: true, accuracy: 100 };
  }

  // Similarity check (basic implementation)
  const similarity = calculateSimilarity(spokenLower, targetLower);

  return {
    isCorrect: similarity > 0.8,
    accuracy: Math.round(similarity * 100),
  };
}

/**
 * Calculate string similarity using Levenshtein distance
 * Used for pronunciation analysis
 */
function calculateSimilarity(str1, str2) {
  const matrix = [];
  const len1 = str1.length;
  const len2 = str2.length;

  for (let i = 0; i <= len2; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= len1; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= len2; i++) {
    for (let j = 1; j <= len1; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  const maxLen = Math.max(len1, len2);
  return maxLen === 0 ? 1 : (maxLen - matrix[len2][len1]) / maxLen;
}

/**
 * Generate AI conversation response
 * Creates contextual responses based on user input
 */
function generateConversationResponse(userInput, analysis) {
  const responses = [
    "Das ist sehr gut! (That's very good!)",
    "Interessant! Erzähl mir mehr. (Interesting! Tell me more.)",
    "Ich verstehe. Wie fühlst du dich dabei? (I understand. How do you feel about that?)",
    "Das ist eine gute Frage. (That's a good question.)",
    "Kannst du das nochmal erklären? (Can you explain that again?)",
    "Ich bin beeindruckt von deinem Deutsch! (I'm impressed with your German!)",
    "Das war sehr gut ausgedrückt! (That was very well expressed!)",
    "Möchtest du über etwas anderes sprechen? (Would you like to talk about something else?)",
  ];

  // Add grammar feedback if needed
  let response = responses[Math.floor(Math.random() * responses.length)];

  if (analysis.grammarScore < 70) {
    response +=
      " Übrigens, hier ist ein kleiner Grammatiktipp: Versuche, die Artikel richtig zu verwenden. (By the way, here's a small grammar tip: Try to use the articles correctly.)";
  }

  return response;
}

/**
 * Practice pronunciation of current word
 * Handles pronunciation practice mode
 */
function practicePronunciation() {
  if (!AppState.recognition) {
    updateSpeechStatus("Speech recognition not available");
    return;
  }

  const currentWord = AppState.pronunciationWords[AppState.currentWordIndex];
  updateSpeechStatus(`Practice saying: "${currentWord.word}"`);

  startListening();
}

/**
 * Play native pronunciation of current word
 * Uses text-to-speech to play the correct pronunciation
 */
function playNativePronunciation() {
  const currentWord = AppState.pronunciationWords[AppState.currentWordIndex];

  if ("speechSynthesis" in window) {
    const utterance = new SpeechSynthesisUtterance(currentWord.word);
    utterance.lang = "de-DE";
    utterance.rate = 0.8;
    speechSynthesis.speak(utterance);
  } else {
    console.warn("Text-to-speech not supported");
  }
}

/**
 * Load current word for pronunciation practice
 * Updates the UI with the current word
 */
function loadCurrentWord() {
  const currentWord = AppState.pronunciationWords[AppState.currentWordIndex];
  document.getElementById("currentWord").textContent = currentWord.word;
  document.querySelector(".word-meaning").textContent = currentWord.meaning;
}

/**
 * Move to previous word in pronunciation practice
 * Updates the current word index and UI
 */
function previousWord() {
  if (AppState.currentWordIndex > 0) {
    AppState.currentWordIndex--;
    loadCurrentWord();
    document.getElementById("pronunciationFeedback").textContent =
      "Click the microphone to practice pronunciation";
    document.getElementById("pronunciationFeedback").className =
      "pronunciation-feedback";
  }
}

/**
 * Move to next word in pronunciation practice
 * Updates the current word index and UI
 */
function nextWord() {
  if (AppState.currentWordIndex < AppState.pronunciationWords.length - 1) {
    AppState.currentWordIndex++;
    loadCurrentWord();
    document.getElementById("pronunciationFeedback").textContent =
      "Click the microphone to practice pronunciation";
    document.getElementById("pronunciationFeedback").className =
      "pronunciation-feedback";
  }
}

/**
 * Load current grammar exercise
 * Updates the UI with the current grammar question
 */
function loadCurrentGrammarExercise() {
  const exercise = AppState.grammarExercises[AppState.currentGrammarIndex];
  document.querySelector(".exercise-instruction").textContent =
    "Complete the sentence with the correct article:";

  // Update the sentence display
  const sentenceParts = exercise.question.split("___");
  const sentenceExercise = document.querySelector(".sentence-exercise");
  sentenceExercise.innerHTML = `
        <span>${sentenceParts[0]}</span>
        <select id="articleSelect">
            <option value="">Choose...</option>
            <option value="der">der</option>
            <option value="die">die</option>
            <option value="das">das</option>
        </select>
        <span>${sentenceParts[1]}</span>
    `;

  // Clear feedback
  document.getElementById("grammarFeedback").textContent = "";
  document.getElementById("grammarFeedback").className = "grammar-feedback";
}

/**
 * Check grammar exercise answer
 * Validates the user's answer and provides feedback
 */
function checkGrammarAnswer() {
  const selectedAnswer = document.getElementById("articleSelect").value;
  const exercise = AppState.grammarExercises[AppState.currentGrammarIndex];
  const feedbackElement = document.getElementById("grammarFeedback");

  if (!selectedAnswer) {
    feedbackElement.textContent = "Please select an answer first.";
    feedbackElement.className = "grammar-feedback error";
    return;
  }

  if (selectedAnswer === exercise.correct) {
    feedbackElement.textContent = `Correct! ${exercise.explanation}`;
    feedbackElement.className = "grammar-feedback success";

    // Award XP
    awardXP(15);

    // Move to next exercise after delay
    setTimeout(() => {
      nextGrammarExercise();
    }, 3000);
  } else {
    feedbackElement.textContent = `Incorrect. The correct answer is "${exercise.correct}". ${exercise.explanation}`;
    feedbackElement.className = "grammar-feedback error";
  }

  updateProgressDisplay();
}

/**
 * Move to next grammar exercise
 * Updates the current exercise index and UI
 */
function nextGrammarExercise() {
  if (AppState.currentGrammarIndex < AppState.grammarExercises.length - 1) {
    AppState.currentGrammarIndex++;
    loadCurrentGrammarExercise();
  } else {
    // Reset to first exercise
    AppState.currentGrammarIndex = 0;
    loadCurrentGrammarExercise();
  }
}

/**
 * Award XP to the user
 * Updates progress and checks for level ups
 */
function awardXP(amount) {
  AppState.currentXP += amount;

  // Check for level up
  const xpNeeded = AppState.currentLevel * 100;
  if (AppState.currentXP >= xpNeeded) {
    AppState.currentLevel++;
    AppState.currentXP = 0;
    showLevelUpNotification();
  }

  updateProgressDisplay();
  saveUserProgress();
}

/**
 * Show level up notification
 * Displays a celebration when user levels up
 */
function showLevelUpNotification() {
  // Create a temporary notification
  const notification = document.createElement("div");
  notification.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: linear-gradient(135deg, #667eea, #764ba2);
        color: white;
        padding: 30px;
        border-radius: 16px;
        font-size: 1.5rem;
        font-weight: 600;
        z-index: 1000;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
        text-align: center;
    `;
  notification.textContent = `🎉 Level Up! You're now level ${AppState.currentLevel}!`;

  document.body.appendChild(notification);

  // Remove notification after 3 seconds
  setTimeout(() => {
    document.body.removeChild(notification);
  }, 3000);
}

/**
 * Update progress display
 * Updates the UI with current level and XP
 */
function updateProgressDisplay() {
  document.getElementById("currentLevel").textContent = AppState.currentLevel;

  const xpNeeded = AppState.currentLevel * 100;
  const xpProgress = (AppState.currentXP / xpNeeded) * 100;
  document.getElementById("xpProgress").style.width = xpProgress + "%";
  document.getElementById(
    "xpText"
  ).textContent = `${AppState.currentXP}/${xpNeeded} XP`;
}

/**
 * Update feedback panel
 * Shows current performance metrics
 */
function updateFeedbackPanel(analysis) {
  if (analysis.pronunciationScore !== null) {
    document.getElementById("accuracyScore").textContent =
      analysis.pronunciationScore + "%";
  }

  if (analysis.grammarScore !== null) {
    document.getElementById("fluencyScore").textContent =
      analysis.grammarScore + "%";
  }

  document.getElementById("streakCount").textContent =
    AppState.streak + " days";
}

/**
 * Update progress from speech analysis
 * Processes speech analysis results for progress tracking
 */
function updateProgressFromSpeech(analysis) {
  // Award XP based on performance
  let xpAward = 5; // Base XP

  if (analysis.pronunciationScore > 80) xpAward += 5;
  if (analysis.grammarScore > 80) xpAward += 5;
  if (analysis.fluencyScore > 80) xpAward += 5;

  awardXP(xpAward);
}

/**
 * Update progress from text analysis
 * Processes text analysis results for progress tracking
 */
function updateProgressFromText(analysis) {
  // Award XP based on performance
  let xpAward = 3; // Base XP for text input

  if (analysis.grammarScore > 80) xpAward += 3;
  if (analysis.fluencyScore > 80) xpAward += 3;

  awardXP(xpAward);
}

/**
 * Update achievements display
 * Shows unlocked achievements
 */
function updateAchievements() {
  const achievementList = document.getElementById("achievementList");
  const achievements = achievementList.querySelectorAll(".achievement");

  achievements.forEach((achievement, index) => {
    if (AppState.achievements.includes(index)) {
      achievement.classList.remove("locked");
      achievement.classList.add("unlocked");
    }
  });
}

/**
 * Check and unlock achievements
 * Evaluates progress and unlocks new achievements
 */
function checkAchievements() {
  const newAchievements = [];

  // First conversation achievement
  if (
    AppState.conversationHistory.length > 0 &&
    !AppState.achievements.includes(0)
  ) {
    newAchievements.push(0);
  }

  // Perfect pronunciation achievement
  if (AppState.currentLevel >= 3 && !AppState.achievements.includes(1)) {
    newAchievements.push(1);
  }

  // Week streak achievement
  if (AppState.streak >= 7 && !AppState.achievements.includes(2)) {
    newAchievements.push(2);
  }

  // Add new achievements
  newAchievements.forEach((achievement) => {
    AppState.achievements.push(achievement);
    showAchievementNotification(achievement);
  });

  if (newAchievements.length > 0) {
    updateAchievements();
    saveUserProgress();
  }
}

/**
 * Show achievement notification
 * Displays when a new achievement is unlocked
 */
function showAchievementNotification(achievementIndex) {
  const achievementNames = [
    "First Conversation",
    "Perfect Pronunciation",
    "Week Streak",
  ];

  const achievementIcons = ["🏆", "🎯", "📈"];

  const notification = document.createElement("div");
  notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: linear-gradient(135deg, #f39c12, #e67e22);
        color: white;
        padding: 20px;
        border-radius: 12px;
        font-size: 1.1rem;
        font-weight: 600;
        z-index: 1000;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
        animation: slideIn 0.3s ease-out;
    `;
  notification.textContent = `${achievementIcons[achievementIndex]} Achievement Unlocked: ${achievementNames[achievementIndex]}`;

  document.body.appendChild(notification);

  // Remove notification after 4 seconds
  setTimeout(() => {
    document.body.removeChild(notification);
  }, 4000);
}

/**
 * Save user progress to localStorage
 * Persists user data between sessions
 */
function saveUserProgress() {
  const progressData = {
    currentLevel: AppState.currentLevel,
    currentXP: AppState.currentXP,
    streak: AppState.streak,
    achievements: AppState.achievements,
    conversationHistory: AppState.conversationHistory.slice(-50), // Keep last 50 messages
  };

  localStorage.setItem("deutschMasterProgress", JSON.stringify(progressData));
  console.log("User progress saved");
}

/**
 * Load user progress from localStorage
 * Restores user data from previous sessions
 */
function loadUserProgress() {
  const savedProgress = localStorage.getItem("deutschMasterProgress");

  if (savedProgress) {
    try {
      const progressData = JSON.parse(savedProgress);
      AppState.currentLevel = progressData.currentLevel || 1;
      AppState.currentXP = progressData.currentXP || 0;
      AppState.streak = progressData.streak || 0;
      AppState.achievements = progressData.achievements || [];
      AppState.conversationHistory = progressData.conversationHistory || [];

      console.log("User progress loaded");
    } catch (error) {
      console.error("Error loading user progress:", error);
    }
  }

  updateProgressDisplay();
  updateAchievements();
}

// Export functions for testing (if needed)
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    AppState,
    analyzeGermanSpeech,
    analyzeGermanText,
    analyzePronunciation,
    calculateSimilarity,
  };
}
