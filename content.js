// Content script for Read Manager - Floating button

let currentItem = null;

// Check if current URL is bookmarked
async function checkBookmarkStatus() {
  try {
    if (!chrome.runtime?.id) return null;
    
    const result = await chrome.storage.local.get(['readItems']);
    const items = result.readItems || [];
    return items.find(item => item.url === window.location.href);
  } catch (error) {
    console.debug('Could not check bookmark status:', error);
    return null;
  }
}

// Save current page to bookmarks
async function saveToBookmark() {
  try {
    const item = {
      id: Date.now(),
      title: document.title,
      url: window.location.href,
      domain: window.location.hostname,
      favicon: document.querySelector('link[rel*="icon"]')?.href || '',
      folder: 'General',
      status: 'unread',
      favorite: false,
      addedAt: new Date().toISOString(),
      readProgress: 0,
      estimatedReadTime: '5-10 min',
      tags: []
    };

    const result = await chrome.storage.local.get(['readItems']);
    const items = result.readItems || [];
    items.unshift(item);
    
    await chrome.storage.local.set({ readItems: items });
    currentItem = item;
    
    return true;
  } catch (error) {
    console.error('Could not save bookmark:', error);
    return false;
  }
}

// Mark item as completed
async function markAsComplete() {
  try {
    const result = await chrome.storage.local.get(['readItems']);
    const items = result.readItems || [];
    const item = items.find(i => i.url === window.location.href);
    
    if (item) {
      item.status = 'completed';
      item.readProgress = 100;
      await chrome.storage.local.set({ readItems: items });
      currentItem = item;
      return true;
    }
    return false;
  } catch (error) {
    console.error('Could not mark as complete:', error);
    return false;
  }
}

// Remove from bookmarks
async function removeFromBookmark() {
  try {
    const result = await chrome.storage.local.get(['readItems']);
    const items = result.readItems || [];
    const filtered = items.filter(i => i.url !== window.location.href);
    
    await chrome.storage.local.set({ readItems: filtered });
    currentItem = null;
    
    return true;
  } catch (error) {
    console.error('Could not remove bookmark:', error);
    return false;
  }
}

// Create floating button with popup
async function createFloatingButton() {
  // Don't add button if extension context is invalid
  if (!chrome.runtime?.id) {
    console.log('Extension context invalid, skipping button');
    return;
  }

  // Check if button already exists
  if (document.getElementById('read-manager-float-btn')) {
    return;
  }

  // Check if floating button is enabled in settings
  try {
    const result = await chrome.storage.local.get(['settings']);
    const settings = result.settings || { showFloatingButton: true };
    
    if (!settings.showFloatingButton) {
      console.log('Floating button disabled in settings');
      return;
    }
  } catch (error) {
    console.log('Could not load settings, showing button by default');
  }

  // Create container
  const container = document.createElement('div');
  container.id = 'read-manager-float-container';
  container.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    z-index: 999999;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  `;

  // Create button
  const button = document.createElement('div');
  button.id = 'read-manager-float-btn';
  button.innerHTML = '📚';
  button.title = 'Read Manager';
  button.style.cssText = `
    width: 50px;
    height: 50px;
    border-radius: 50%;
    background: linear-gradient(135deg, #10b981 0%, #059669 100%);
    color: white;
    font-size: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(16, 185, 129, 0.4);
    transition: transform 0.3s, box-shadow 0.3s;
  `;

  // Create popup menu
  const popup = document.createElement('div');
  popup.id = 'read-manager-popup';
  popup.style.cssText = `
    position: absolute;
    bottom: 60px;
    right: 0;
    background: white;
    border-radius: 8px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.15);
    padding: 8px;
    min-width: 180px;
    opacity: 0;
    visibility: hidden;
    transform: translateY(10px);
    transition: all 0.3s;
  `;

  // Container hover effects - this keeps popup visible when moving from button to popup
  container.addEventListener('mouseenter', async () => {
    button.style.transform = 'scale(1.1)';
    button.style.boxShadow = '0 6px 16px rgba(16, 185, 129, 0.5)';
    
    // Show popup and update options
    popup.style.opacity = '1';
    popup.style.visibility = 'visible';
    popup.style.transform = 'translateY(0)';
    
    // Check bookmark status and update popup
    currentItem = await checkBookmarkStatus();
    updatePopupOptions();
  });

  container.addEventListener('mouseleave', () => {
    button.style.transform = 'scale(1)';
    button.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.4)';
    
    // Hide popup
    popup.style.opacity = '0';
    popup.style.visibility = 'hidden';
    popup.style.transform = 'translateY(10px)';
  });

  // Update popup options based on bookmark status
  function updatePopupOptions() {
    if (currentItem) {
      // Already bookmarked - show complete and remove options
      popup.innerHTML = `
        <div class="rm-option" data-action="complete" style="padding: 10px; cursor: pointer; border-radius: 6px; transition: background 0.2s; display: flex; align-items: center; gap: 8px; color: #333; font-size: 14px;">
          <span style="font-size: 18px;">✓</span>
          <span>Mark as Complete</span>
        </div>
        <div class="rm-option" data-action="remove" style="padding: 10px; cursor: pointer; border-radius: 6px; transition: background 0.2s; display: flex; align-items: center; gap: 8px; color: #ef4444; font-size: 14px;">
          <span style="font-size: 18px;">🗑️</span>
          <span>Remove</span>
        </div>
      `;
    } else {
      // Not bookmarked - show save option
      popup.innerHTML = `
        <div class="rm-option" data-action="save" style="padding: 10px; cursor: pointer; border-radius: 6px; transition: background 0.2s; display: flex; align-items: center; gap: 8px; color: #333; font-size: 14px;">
          <span style="font-size: 18px;">➕</span>
          <span>Save to Bookmarks</span>
        </div>
      `;
    }

    // Add click handlers
    popup.querySelectorAll('.rm-option').forEach(option => {
      option.addEventListener('mouseenter', (e) => {
        e.target.closest('.rm-option').style.background = '#f0fdf4';
      });
      option.addEventListener('mouseleave', (e) => {
        e.target.closest('.rm-option').style.background = 'transparent';
      });
      option.addEventListener('click', handleOptionClick);
    });
  }

  // Handle option clicks
  async function handleOptionClick(e) {
    const action = e.target.closest('.rm-option').dataset.action;
    let success = false;
    
    button.style.pointerEvents = 'none';
    
    if (action === 'save') {
      success = await saveToBookmark();
      if (success) {
        button.innerHTML = '✓';
        button.style.background = '#10b981';
      }
    } else if (action === 'complete') {
      success = await markAsComplete();
      if (success) {
        button.innerHTML = '✓';
        button.style.background = '#10b981';
      }
    } else if (action === 'remove') {
      success = await removeFromBookmark();
      if (success) {
        button.innerHTML = '✓';
        button.style.background = '#ef4444';
      }
    }
    
    // Hide popup
    popup.style.opacity = '0';
    popup.style.visibility = 'hidden';
    
    // Reset button after 2 seconds
    setTimeout(() => {
      button.innerHTML = '📚';
      button.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
      button.style.pointerEvents = 'auto';
    }, 2000);
  }

  // Assemble and add to page
  container.appendChild(button);
  container.appendChild(popup);
  document.body.appendChild(container);
}

// Initialize after page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', createFloatingButton);
} else {
  createFloatingButton();
}

// Listen for settings changes to show/hide button dynamically
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.settings) {
    const newSettings = changes.settings.newValue;
    const container = document.getElementById('read-manager-float-container');
    
    if (newSettings && newSettings.showFloatingButton !== undefined) {
      if (newSettings.showFloatingButton) {
        // Show button if it doesn't exist
        if (!container) {
          createFloatingButton();
        } else {
          container.style.display = 'block';
        }
      } else {
        // Hide button
        if (container) {
          container.style.display = 'none';
        }
      }
    }
  }
});