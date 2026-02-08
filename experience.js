
(function () {
  'use strict';

  var STORAGE_KEY = 'body_awareness_visits';
  var GLOBAL_COUNTER_KEY = 'body_awareness_global_counter';
  var OVERLAY_WORDS = [
    { text: 'fat',        top: '18%', left: '35%', rotate: -8  },
    { text: 'ugly',       top: '28%', left: '55%', rotate: 5   },
    { text: 'disgusting', top: '40%', left: '25%', rotate: -3  },
    { text: 'weird',      top: '50%', left: '60%', rotate: 12  },
    { text: 'gross',      top: '60%', left: '38%', rotate: -6  },
    { text: 'too much',   top: '70%', left: '50%', rotate: 4   },
    { text: 'not enough', top: '32%', left: '18%', rotate: -10 }
  ];


  function getVisitData() {
    try {
      var stored = localStorage.getItem(STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch (e) { /* ignore */ }
    return null;
  }

  function saveVisitData(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) { /* ignore */ }
  }

  function trackVisit() {
    var now = Date.now();
    var data = getVisitData();

    if (data) {
      data.visitCount += 1;
      data.totalScans += 1;
      data.timeBetweenScans.push(now - data.lastVisitTime);
      data.lastVisitTime = now;
    } else {
      data = {
        visitCount: 1,
        firstVisitTime: now,
        lastVisitTime: now,
        totalScans: 1,
        timeBetweenScans: [],
        dropOffScreen: null
      };
    }

    saveVisitData(data);
    return data;
  }

  function trackDropOff(screen) {
    var data = getVisitData();
    if (data) {
      data.dropOffScreen = screen;
      saveVisitData(data);
    }
  }

  
  // ---- FIREBASE GLOBAL COUNTER ----
  function getGlobalUserCount(callback) {
    // Wait for Firebase to be ready
    if (!window.firebaseReady || !window.firebaseDB) {
      setTimeout(() => getGlobalUserCount(callback), 100);
      return;
    }

    var counterRef = window.firebaseDB.ref(window.firebaseDB.db, 'stats/totalVisitors');
    window.firebaseDB.onValue(counterRef, function(snapshot) {
      var count = snapshot.val() || 0;
      callback(count);
    });
  }

  function incrementGlobalUserCount() {
    // Wait for Firebase to be ready
    if (!window.firebaseReady || !window.firebaseDB) {
      setTimeout(incrementGlobalUserCount, 100);
      return;
    }

    var updates = {};
    updates['/stats/totalVisitors'] = window.firebaseDB.increment(1);
    
    window.firebaseDB.update(
      window.firebaseDB.ref(window.firebaseDB.db),
      updates
    ).catch(function(error) {
      console.error('Error incrementing counter:', error);
    });
  }

  function displayUserCounter() {
    getGlobalUserCount(function(count) {
      var counterElement = document.getElementById('counter-value');
      if (counterElement) {
        counterElement.textContent = count;
      }
    });
  }


  function showScreen(id) {
  
    var screens = document.querySelectorAll('.screen');
    screens.forEach(function (s) {
      s.classList.remove('active');
    });


    var target = document.getElementById(id);
    if (target) {
      var animatedEls = target.querySelectorAll('.fade-in, .fade-up');
      animatedEls.forEach(function (el) {
    
        el.style.animation = 'none';
        el.offsetHeight; // trigger reflow
        el.style.animation = '';
      });

      target.classList.add('active');
    }
  }

 
  function renderOverlayWords() {
    var container = document.getElementById('overlay-words');
    if (!container) return;

    OVERLAY_WORDS.forEach(function (word, i) {
      var span = document.createElement('span');
      span.className = 'overlay-word';
      span.textContent = word.text;
      span.style.top = word.top;
      span.style.left = word.left;
      span.style.transform = 'rotate(' + word.rotate + 'deg)';

  
      setTimeout(function () {
        span.style.opacity = '0.7';
      }, 2000 + i * 400);

      container.appendChild(span);
    });
  }


  function getVisitNumber(data) {
    return Math.min(data.visitCount, 3);
  }


  function initFirstVisit() {
    showScreen('screen-judgment');
    trackDropOff('judgment');

    document.getElementById('btn-to-question').addEventListener('click', function () {
      showScreen('screen-question');
      trackDropOff('question');
    });

    var choiceBtns = document.querySelectorAll('.choice-btn');
    choiceBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        showScreen('screen-hook');
        trackDropOff('hook');
      });
    });
  }
-
  function initSecondVisit() {
    showScreen('screen-story');

    document.getElementById('btn-to-aftermath').addEventListener('click', function () {
      showScreen('screen-aftermath');
    });
  }


  function initThirdVisit() {
    showScreen('screen-mirror');

    document.getElementById('btn-to-mannequin').addEventListener('click', function () {
      showScreen('screen-mannequin');
      renderOverlayWords();
    });

    document.getElementById('btn-to-final').addEventListener('click', function () {
      showScreen('screen-final');
    });

    document.getElementById('btn-pledge').addEventListener('click', function () {
      document.getElementById('pledge-area').classList.add('hidden');
      document.getElementById('pledge-done').classList.remove('hidden');
    });
  }

  // ---- INIT ----
  function init() {
    // Check if this is a new unique user
    var existingData = getVisitData();
    var isNewUser = !existingData;
    
    // Track visit (increments visitCount)
    var data = trackVisit();
    
    // Increment global user counter only for brand new users
    if (isNewUser) {
      incrementGlobalUserCount();
    }
    
    // Display and listen to global counter updates
    displayUserCounter();
    
    // Re-display counter every 2 seconds to stay in sync with other devices
    setInterval(displayUserCounter, 2000);
    
    var visit = getVisitNumber(data);

    // Log analytics (for debugging / console tracking)
    console.log('--- Body Awareness Analytics ---');
    console.log('Visit #' + data.visitCount);
    console.log('Total scans: ' + data.totalScans);
    console.log('Time gaps (ms): ' + JSON.stringify(data.timeBetweenScans));
    console.log('Last drop-off: ' + data.dropOffScreen);
    console.log('-------------------------------');

    if (visit === 1) {
      initFirstVisit();
    } else if (visit === 2) {
      initSecondVisit();
    } else {
      initThirdVisit();
    }
  }

  // Wait for DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
