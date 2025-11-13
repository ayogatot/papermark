// Background service worker for Read Manager

chrome.runtime.onInstalled.addListener(() => {
    // Create context menu
    chrome.contextMenus.create({
      id: 'save-to-read-manager',
      title: 'Save to Read Manager',
      contexts: ['page', 'link']
    });
    
    // Set default folders
    chrome.storage.local.get(['folders'], (result) => {
      if (!result.folders) {
        chrome.storage.local.set({
          folders: ['General', 'Work', 'Personal', 'Learning']
        });
      }
    });
  });
  
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'save-to-read-manager') {
      savePage(tab);
    }
  });
  
  async function savePage(tab) {
    const item = {
      id: Date.now(),
      title: tab.title,
      url: tab.url,
      domain: new URL(tab.url).hostname,
      favicon: tab.favIconUrl || '',
      folder: 'General',
      status: 'unread',
      favorite: false,
      addedAt: new Date().toISOString(),
      readProgress: 0,
      estimatedReadTime: estimateReadTime(tab.url),
      tags: []
    };
  
    const result = await chrome.storage.local.get(['readItems']);
    const items = result.readItems || [];
    items.unshift(item);
    
    await chrome.storage.local.set({ readItems: items });
    
    // Show notification
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: 'Read Manager',
      message: `"${tab.title}" has been saved!`
    });
  }
  
  function estimateReadTime(url) {
    if (url.includes('medium.com') || url.includes('blog')) return '5-7 min';
    if (url.includes('news')) return '3-5 min';
    if (url.includes('github')) return '10-15 min';
    return '5-10 min';
  }
  
// Handle extension icon click
chrome.action.onClicked.addListener((tab) => {
  chrome.action.setPopup({ popup: 'popup.html' });
});

// No tracking needed - content script handles everything directly