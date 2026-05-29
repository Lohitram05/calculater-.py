/* ==========================================================================
   Aether Calc - Core Application Logic
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const container = document.getElementById('calculator-container');
  const expressionDisplay = document.getElementById('expression-display');
  const resultDisplay = document.getElementById('result-display');
  
  // Controls
  const btnAudio = document.getElementById('btn-audio');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  const btnHistory = document.getElementById('btn-history');
  const btnCloseHistory = document.getElementById('btn-close-history');
  const historySidebar = document.getElementById('history-sidebar');
  const historyList = document.getElementById('history-list');
  const btnClearHistory = document.getElementById('btn-clear-history');
  
  // Theme selectors
  const themeDots = document.querySelectorAll('.theme-dot');
  
  // Mode selectors
  const modeStandard = document.getElementById('mode-standard');
  const modeScientific = document.getElementById('mode-scientific');
  const angleModeContainer = document.getElementById('angle-mode-container');
  const btnAngleMode = document.getElementById('btn-angle-mode');
  
  // Keypads
  const btnCopy = document.getElementById('btn-copy');
  const buttons = document.querySelectorAll('.btn');

  // Application State
  let expression = '';
  let result = '0';
  let isScientific = false;
  let isAngleRad = false; // false = DEG, true = RAD
  let isAudioOn = true;
  let history = [];
  let shouldResetOnNextInput = false;

  // Initialize App
  init();

  function init() {
    setupThemes();
    setupAudio();
    setupHistory();
    setupModeSwitcher();
    setupKeypad();
    setupKeyboardListeners();
    setupCopyButton();
  }

  /* ==========================================================================
     Theme Management
     ========================================================================== */
  function setupThemes() {
    const savedTheme = localStorage.getItem('aether-theme') || 'obsidian';
    applyTheme(savedTheme);

    themeDots.forEach(dot => {
      dot.addEventListener('click', () => {
        const theme = dot.dataset.theme;
        applyTheme(theme);
        playClickSound();
      });
    });
  }

  function applyTheme(themeName) {
    // Remove existing themes
    document.body.classList.remove('theme-obsidian', 'theme-alabaster', 'theme-neon');
    document.body.classList.add(`theme-theme-${themeName}`); // Fallback helper
    document.body.className = `theme-${themeName}`; // Force sets

    // Update active class on selector dots
    themeDots.forEach(dot => {
      if (dot.dataset.theme === themeName) {
        dot.classList.add('active');
      } else {
        dot.classList.remove('active');
      }
    });

    localStorage.setItem('aether-theme', themeName);
  }

  /* ==========================================================================
     Audio Synthesizer (Zero Assets Sound Feedback)
     ========================================================================== */
  function setupAudio() {
    // Sync state from localStorage
    const savedAudio = localStorage.getItem('aether-audio');
    if (savedAudio !== null) {
      isAudioOn = savedAudio === 'true';
    }
    updateAudioUI();

    btnAudio.addEventListener('click', () => {
      isAudioOn = !isAudioOn;
      localStorage.setItem('aether-audio', isAudioOn);
      updateAudioUI();
      if (isAudioOn) {
        playClickSound();
      }
    });
  }

  function updateAudioUI() {
    if (isAudioOn) {
      iconSoundOn.classList.remove('hidden');
      iconSoundOff.classList.add('hidden');
      btnAudio.classList.add('active');
    } else {
      iconSoundOn.classList.add('hidden');
      iconSoundOff.classList.remove('hidden');
      btnAudio.classList.remove('active');
    }
  }

  function playClickSound() {
    if (!isAudioOn) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.type = 'sine';
      // Subtle organic short pop sound
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.05);
      
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
      
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.05);
    } catch (e) {
      console.warn("AudioContext playback blocked/unsupported", e);
    }
  }

  /* ==========================================================================
     History Management
     ========================================================================== */
  function setupHistory() {
    // Load history
    const savedHistory = localStorage.getItem('aether-history');
    if (savedHistory) {
      try {
        history = JSON.parse(savedHistory);
      } catch (e) {
        history = [];
      }
    }
    renderHistory();

    // Toggle history drawer
    btnHistory.addEventListener('click', () => {
      historySidebar.classList.toggle('active');
      btnHistory.classList.toggle('active');
      playClickSound();
    });

    btnCloseHistory.addEventListener('click', () => {
      historySidebar.classList.remove('active');
      btnHistory.classList.remove('active');
      playClickSound();
    });

    // Clear History
    btnClearHistory.addEventListener('click', () => {
      history = [];
      localStorage.removeItem('aether-history');
      renderHistory();
      playClickSound();
    });
  }

  function saveHistoryItem(exp, res) {
    // Avoid duplicate adjacent logs
    if (history.length > 0 && history[0].expression === exp && history[0].result === res) {
      return;
    }
    history.unshift({ expression: exp, result: res });
    // Cap history at 50 records
    if (history.length > 50) history.pop();
    localStorage.setItem('aether-history', JSON.stringify(history));
    renderHistory();
  }

  function renderHistory() {
    if (history.length === 0) {
      historyList.innerHTML = '<div class="empty-history">No calculations yet</div>';
      return;
    }

    historyList.innerHTML = '';
    history.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'history-item';
      card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `Recall expression: ${item.expression} equals ${item.result}`);
      
      card.innerHTML = `
        <div class="history-item-exp">${item.expression}</div>
        <div class="history-item-res">${item.result}</div>
      `;

      card.addEventListener('click', () => {
        expression = item.expression;
        result = item.result;
        shouldResetOnNextInput = false;
        updateDisplay();
        historySidebar.classList.remove('active');
        btnHistory.classList.remove('active');
        playClickSound();
      });

      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          card.click();
        }
      });

      historyList.appendChild(card);
    });
  }

  /* ==========================================================================
     Mode Switcher Layout (Standard vs Scientific)
     ========================================================================== */
  function setupModeSwitcher() {
    const savedMode = localStorage.getItem('aether-mode') || 'standard';
    setMode(savedMode);

    modeStandard.addEventListener('click', () => {
      setMode('standard');
      playClickSound();
    });

    modeScientific.addEventListener('click', () => {
      setMode('scientific');
      playClickSound();
    });

    // Angle Mode RAD/DEG Toggle
    btnAngleMode.addEventListener('click', () => {
      isAngleRad = !isAngleRad;
      btnAngleMode.innerText = isAngleRad ? 'RAD' : 'DEG';
      btnAngleMode.setAttribute('aria-label', `Angle calculation set to ${isAngleRad ? 'Radians' : 'Degrees'}`);
      playClickSound();
      // Recalculate expression live if needed
      triggerLiveEvaluation();
    });
  }

  function setMode(mode) {
    const isSci = mode === 'scientific';
    isScientific = isSci;
    localStorage.setItem('aether-mode', mode);

    const scientificGrid = document.getElementById('scientific-grid');

    if (isSci) {
      modeStandard.classList.remove('active');
      modeScientific.classList.add('active');
      container.classList.add('scientific-active');
      scientificGrid.classList.remove('hidden');
      angleModeContainer.classList.remove('hidden');
    } else {
      modeStandard.classList.add('active');
      modeScientific.classList.remove('active');
      container.classList.remove('scientific-active');
      scientificGrid.classList.add('hidden');
      angleModeContainer.classList.add('hidden');
    }
  }

  /* ==========================================================================
     Keypad Input Handling
     ========================================================================== */
  function setupKeypad() {
    buttons.forEach(button => {
      button.addEventListener('click', () => {
        const val = button.dataset.val;
        handleInput(val);
        playClickSound();
      });
    });
  }

  function handleInput(val) {
    if (shouldResetOnNextInput) {
      // If we just evaluated, typing a digit overrides the screen, typing an operator appends to the result
      if (/\d|\.|pi|e|sin|cos|tan|log|ln|sqrt|abs|parentheses/.test(val)) {
        expression = '';
      } else if (['+', '-', '*', '/', '^', 'factorial', '%'].includes(val)) {
        // If result was an error, don't append to it
        if (result === 'Error' || result === 'Infinity' || result === 'NaN') {
          expression = '';
        } else {
          expression = result;
        }
      }
      shouldResetOnNextInput = false;
    }

    switch (val) {
      case 'clear':
        expression = '';
        result = '0';
        break;
      case 'backspace':
        handleBackspace();
        break;
      case 'parentheses':
        handleParentheses();
        break;
      case '=':
        performFinalEvaluation();
        break;
      case 'factorial':
        appendFactorial();
        break;
      case 'sin':
      case 'cos':
      case 'tan':
      case 'log':
      case 'ln':
      case 'sqrt':
      case 'abs':
        expression += val + '(';
        break;
      case 'pi':
        expression += 'π';
        break;
      case 'deg-rad':
        // Safe check for inline button if toggled
        btnAngleMode.click();
        return;
      default:
        // Prevent multiple decimals in a single number token
        if (val === '.') {
          if (canAppendDecimal()) {
            expression += '.';
          }
        } else {
          expression += val;
        }
        break;
    }

    updateDisplay();
    // Do background live calculation for interactive preview
    if (val !== '=') {
      triggerLiveEvaluation();
    }
  }

  function handleBackspace() {
    if (expression.length === 0) return;

    // Check if we are deleting a function word (e.g., 'sin(', 'log(', etc.)
    const checkWords = ['sin(', 'cos(', 'tan(', 'log(', 'ln(', 'sqrt(', 'abs('];
    let deletedWord = false;
    
    for (let word of checkWords) {
      if (expression.endsWith(word)) {
        expression = expression.slice(0, -word.length);
        deletedWord = true;
        break;
      }
    }

    if (!deletedWord) {
      expression = expression.slice(0, -1);
    }
  }

  function handleParentheses() {
    let openCount = 0;
    for (let char of expression) {
      if (char === '(') openCount++;
      if (char === ')') openCount--;
    }

    const lastChar = expression.slice(-1);
    
    // If the expression ends in a digit, pi, e, or closing parenthesis, and we have open parentheses, close it.
    if ((/\d|\)|π|e/.test(lastChar)) && openCount > 0) {
      expression += ')';
    } else {
      // If it ends in a number, auto-multiply e.g. 5( -> 5*(
      if (/\d|\)|π|e/.test(lastChar) && expression.length > 0) {
        expression += '×(';
      } else {
        expression += '(';
      }
    }
  }

  function appendFactorial() {
    const lastChar = expression.slice(-1);
    if (/\d|\)|π|e/.test(lastChar) && expression.length > 0) {
      expression += '!';
    }
  }

  function canAppendDecimal() {
    // Find the last number token in the expression
    const tokens = expression.split(/[\+\−\-\*×\/÷\(\)\^]/);
    const lastToken = tokens[tokens.length - 1];
    return !lastToken.includes('.');
  }

  function updateDisplay() {
    // Render formula nicely on screen
    expressionDisplay.innerText = expression;
    resultDisplay.innerText = result;

    // Auto-scroll displays to the right
    expressionDisplay.parentElement.scrollLeft = expressionDisplay.parentElement.scrollWidth;
    resultDisplay.scrollLeft = resultDisplay.scrollWidth;
  }

  /* ==========================================================================
     Math Parsing and Calculation engine
     ========================================================================== */
  function triggerLiveEvaluation() {
    if (expression.trim() === '') {
      result = '0';
      updateDisplay();
      return;
    }

    try {
      // Close open brackets in the background to preview
      let completedExpr = closeParentheses(expression);
      const evalRes = evaluateExpression(completedExpr);
      
      // format result
      result = formatResult(evalRes);
    } catch (e) {
      // In typing mode, we don't display errors, just keep the current valid preview or keep empty
    }
    updateDisplay();
  }

  function performFinalEvaluation() {
    if (expression.trim() === '') return;

    try {
      let completedExpr = closeParentheses(expression);
      const evalRes = evaluateExpression(completedExpr);
      
      const formatted = formatResult(evalRes);
      
      // Log history before resetting screen
      saveHistoryItem(expression, formatted);
      
      result = formatted;
      shouldResetOnNextInput = true;
    } catch (e) {
      result = 'Error';
      shouldResetOnNextInput = true;
    }
    updateDisplay();
  }

  function closeParentheses(expr) {
    let openCount = 0;
    for (let char of expr) {
      if (char === '(') openCount++;
      if (char === ')') openCount--;
    }
    while (openCount > 0) {
      expr += ')';
      openCount--;
    }
    return expr;
  }

  function evaluateExpression(expr) {
    // Map visible symbols to JS equivalents
    let parsed = expr
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/π/g, 'pi')
      .replace(/\^/g, '**');

    // Parse factorials (e.g. 5! -> fact(5))
    let lastParsed;
    do {
      lastParsed = parsed;
      // Match number/variable factorials: e.g. 5!, 5.5!, pi!, e!
      parsed = parsed.replace(/(\d+(?:\.\d+)?|\bpi\b|\be\b)!/g, 'fact($1)');
      // Match bracketed factorials: e.g. (2+3)!
      parsed = parsed.replace(/\(([^()]+)\)!/g, 'fact($1)');
    } while (parsed !== lastParsed);

    // Parse percentages
    parsed = parsed.replace(/%/g, '/100');

    // Security validation of formula
    const safeString = parsed
      .replace(/(?:sin|cos|tan|log|ln|sqrt|abs|fact|pi|e)/g, '')
      .replace(/[\d\s.+\-*/%^()]/g, '');

    if (safeString.trim() !== '') {
      throw new Error("Invalid symbols");
    }

    // Scoped environment definitions
    const fact = (n) => {
      if (n < 0) return NaN;
      if (n === 0 || n === 1) return 1;
      if (n > 170) return Infinity; // Prevent execution hang
      
      // Floor fractional inputs for standard factorial definition
      const integerPart = Math.floor(n);
      let r = 1;
      for (let i = 2; i <= integerPart; i++) r *= i;
      return r;
    };

    const sin = (x) => {
      const angle = isAngleRad ? x : x * Math.PI / 180;
      const res = Math.sin(angle);
      return Math.abs(res) < 1e-14 ? 0 : res;
    };

    const cos = (x) => {
      const angle = isAngleRad ? x : x * Math.PI / 180;
      const res = Math.cos(angle);
      return Math.abs(res) < 1e-14 ? 0 : res;
    };

    const tan = (x) => {
      const angle = isAngleRad ? x : x * Math.PI / 180;
      if (!isAngleRad && Math.abs((x - 90) % 180) === 0) {
        return Infinity;
      }
      const res = Math.tan(angle);
      return Math.abs(res) < 1e-14 ? 0 : res;
    };

    const log = (x) => Math.log10(x);
    const ln = (x) => Math.log(x);
    const sqrt = (x) => Math.sqrt(x);
    const abs = (x) => Math.abs(x);

    // Evaluate in closed scope
    const evaluator = new Function(
      'fact', 'sin', 'cos', 'tan', 'log', 'ln', 'sqrt', 'abs', 'pi', 'e',
      `return (${parsed});`
    );

    const evaluationResult = evaluator(fact, sin, cos, tan, log, ln, sqrt, abs, Math.PI, Math.E);
    
    if (typeof evaluationResult !== 'number' || isNaN(evaluationResult)) {
      throw new Error("Invalid output");
    }
    return evaluationResult;
  }

  function formatResult(val) {
    if (val === Infinity) return 'Infinity';
    if (val === -Infinity) return '-Infinity';
    
    // Avoid extra long decimal artifacts (e.g. 0.1 + 0.2 = 0.30000000000000004)
    let formatted = Number(val.toFixed(12));
    
    // Convert back to string and strip trailing zeros on decimals
    let strVal = formatted.toString();
    if (strVal.includes('.')) {
      strVal = strVal.replace(/\.?0+$/, '');
    }

    // Limit maximum character length to fit display
    if (strVal.length > 15) {
      if (Math.abs(val) >= 1e12 || Math.abs(val) < 1e-6) {
        return val.toExponential(8);
      }
      return strVal.slice(0, 15);
    }
    
    return strVal;
  }

  /* ==========================================================================
     Keyboard Listeners & Animations
     ========================================================================== */
  function setupKeyboardListeners() {
    document.addEventListener('keydown', (e) => {
      // Ignore keys inside input text boxes if any existed
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      let keyVal = null;
      let prevent = true;

      const key = e.key;

      if (key >= '0' && key <= '9') {
        keyVal = key;
      } else {
        switch (key) {
          case '0':
            keyVal = '0';
            break;
          case '.':
          case ',':
            keyVal = '.';
            break;
          case '+':
            keyVal = '+';
            break;
          case '-':
            keyVal = '-';
            break;
          case '*':
          case 'x':
          case 'X':
            keyVal = '*';
            break;
          case '/':
            keyVal = '/';
            break;
          case '%':
            keyVal = '%';
            break;
          case '^':
            keyVal = '^';
            break;
          case '!':
            keyVal = 'factorial';
            break;
          case '(':
          case ')':
            keyVal = 'parentheses'; // maps to smart parentheses toggle
            break;
          case 'Enter':
          case '=':
            keyVal = '=';
            break;
          case 'Backspace':
            keyVal = 'backspace';
            break;
          case 'Escape':
          case 'Delete':
            keyVal = 'clear';
            break;
          // Scientific letters mapping
          case 's':
          case 'S':
            keyVal = 'sin';
            break;
          case 'c':
          case 'C':
            // Check if user is trying to clear
            if (e.ctrlKey) {
              keyVal = 'clear';
            } else {
              keyVal = 'cos';
            }
            break;
          case 't':
          case 'T':
            keyVal = 'tan';
            break;
          case 'l':
          case 'L':
            keyVal = 'log';
            break;
          case 'n':
          case 'N':
            keyVal = 'ln';
            break;
          case 'r':
          case 'R':
            keyVal = 'sqrt';
            break;
          case 'p':
          case 'P':
            keyVal = 'pi';
            break;
          default:
            prevent = false;
            break;
        }
      }

      if (keyVal !== null) {
        if (prevent) e.preventDefault();
        handleInput(keyVal);
        playClickSound();
        triggerButtonAnimation(keyVal);
      }
    });
  }

  function triggerButtonAnimation(val) {
    // Find the DOM button matching this action
    let button = null;
    
    buttons.forEach(btn => {
      if (btn.dataset.val === val) {
        button = btn;
      }
    });

    if (button) {
      button.classList.add('keyboard-active');
      setTimeout(() => {
        button.classList.remove('keyboard-active');
      }, 100);
    }
  }

  /* ==========================================================================
     Copy Result to Clipboard
     ========================================================================== */
  function setupCopyButton() {
    btnCopy.addEventListener('click', () => {
      const textToCopy = resultDisplay.innerText;
      if (textToCopy === 'Error' || textToCopy === '0' && expression === '') return;

      navigator.clipboard.writeText(textToCopy)
        .then(() => {
          btnCopy.classList.add('copied');
          playClickSound();
          setTimeout(() => {
            btnCopy.classList.remove('copied');
          }, 2000);
        })
        .catch(err => {
          console.error('Failed to copy to clipboard: ', err);
        });
    });
  }
});
