(function() {
  console.log('!!! ULTRA EMERGENCY NOTIFICATION FIX AKTIVOVÁN !!!');
  
  // SUPPRESS WALLETBOT.ME CORS ERRORS
  const originalConsoleError = console.error;
  const originalConsoleWarn = console.warn;
  
  console.error = function(...args) {
    const message = args.join(' ');
    if (message.includes('walletbot.me') || 
        message.includes('Access-Control-Allow-Origin') ||
        message.includes('EventSource cannot load') ||
        message.includes('bridge/events') ||
        (message.includes('429') && message.includes('CORS'))) {
      // Suppress these specific CORS errors from walletbot
      return;
    }
    originalConsoleError.apply(console, args);
  };
  
  console.warn = function(...args) {
    const message = args.join(' ');
    if (message.includes('walletbot.me') || 
        message.includes('Access-Control-Allow-Origin') ||
        message.includes('EventSource cannot load') ||
        message.includes('bridge/events')) {
      // Suppress these specific warnings from walletbot
      return;
    }
    originalConsoleWarn.apply(console, args);
  };
  
  // SUPPRESS NETWORK ERRORS FROM EVENTSOURCE
  window.addEventListener('error', function(event) {
    if (event.message && (
        event.message.includes('walletbot.me') ||
        event.message.includes('EventSource') ||
        event.message.includes('bridge/events') ||
        event.message.includes('429')
    )) {
      event.preventDefault();
      event.stopPropagation();
      return false;
    }
  }, true);
  
  // ULTRA AGRESIVNÍ ČIŠTĚNÍ NOTIFIKACÍ
  function ultraCleanNotification(text) {
    // Cokoliv co vypadá podezřele, nahradíme bezpečnou zprávou
    if (!text || typeof text !== 'string') return "Zpráva ze systému PizzaPenny";
    if (text.includes('<') || text.includes('>') || text.includes('DOCTYPE') || 
        text.includes('html') || text.includes('script') || text.includes('object') ||
        text.includes('undefined') || text.includes('null') || text.length > 200) {
      return "Zpráva ze systému PizzaPenny";
    }
    return text;
  }

  // INTERCEPT VŠECH API VOLÁNÍ - FETCH
  const originalFetch = window.fetch;
  window.fetch = async function(...args) {
    const response = await originalFetch.apply(this, args);
    
    // Interceptovat všechny API odpovědi
    const clone = response.clone();
    try {
      const data = await clone.json();
      
      // Rekurzivní čištění všech objektů a polí
      function cleanRecursively(obj) {
        if (!obj) return obj;
        
        if (Array.isArray(obj)) {
          return obj.map(cleanRecursively);
        }
        
        if (typeof obj === 'object') {
          const newObj = {};
          for (const key in obj) {
            if (key === 'message' || key === 'content') {
              newObj[key] = ultraCleanNotification(obj[key]);
            } else {
              newObj[key] = cleanRecursively(obj[key]);
            }
          }
          return newObj;
        }
        
        return obj;
      }
      
      // Vyčistit všechna data
      const cleanedData = cleanRecursively(data);
      
      // Vrátit vyčištěná data
      return new Response(JSON.stringify(cleanedData), {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers
      });
    } catch (e) {
      // Při chybě vrátit originální odpověď
      return response;
    }
  };

  // INTERCEPT WEBSOCKETU
  if (window.io) {
    const originalOn = window.io.Socket.prototype.on;
    window.io.Socket.prototype.on = function(event, callback) {
      return originalOn.call(this, event, function(data) {
        // Agresivní čištění dat z websocketu
        if (data) {
          if (typeof data === 'object') {
            if (data.message) data.message = ultraCleanNotification(data.message);
            if (data.content) data.content = ultraCleanNotification(data.content);
            if (data.notifications && Array.isArray(data.notifications)) {
              data.notifications.forEach(n => {
                if (n.message) n.message = ultraCleanNotification(n.message);
                if (n.content) n.content = ultraCleanNotification(n.content);
              });
            }
          }
        }
        callback(data);
      });
    };
  }

  // PŘÍMÁ DOM OPRAVA - běží každou sekundu
  setInterval(function() {
    // Vyčistit notifikační texty v DOM
    const elements = document.querySelectorAll('*');
    elements.forEach(el => {
      // Kontrola na textový obsah prvku
      if (el.childNodes && el.childNodes.length === 1 && el.childNodes[0].nodeType === 3) {
        const text = el.textContent;
        if (text && (text.includes('<html') || text.includes('<!DOCTYPE') || 
            text.includes('script') || text.includes('object Object') || 
            text.length > 200)) {
          el.textContent = "Zpráva ze systému PizzaPenny";
        }
      }
      
      // Kontrola obsahu data atributů
      if (el.dataset) {
        for (const key in el.dataset) {
          if (el.dataset[key] && typeof el.dataset[key] === 'string' &&
              (el.dataset[key].includes('<html') || el.dataset[key].includes('<!DOCTYPE') || 
               el.dataset[key].includes('script') || el.dataset[key].includes('object Object'))) {
            el.dataset[key] = "Zpráva ze systému PizzaPenny";
          }
        }
      }
    });
  }, 1000);

  console.log('ULTRA EMERGENCY NOTIFICATION FIX ÚSPĚŠNĚ NAINSTALOVÁN');
})();
