class ReadManager {
    constructor() {
      this.items = [];
      this.folders = [];
      this.currentFilter = {
        folder: '',
        status: '',
        favorites: false
      };
      this.init();
    }
  
    async init() {
      await this.loadData();
      this.setupEventListeners();
      this.render();
    }
  
    async loadData() {
      const result = await chrome.storage.local.get(['readItems', 'folders']);
      this.items = result.readItems || [];
      this.folders = result.folders || ['General', 'Work', 'Personal', 'Learning'];
    }
  
    async saveData() {
      await chrome.storage.local.set({
        readItems: this.items,
        folders: this.folders
      });
    }
  
    setupEventListeners() {
      document.getElementById('save-current').addEventListener('click', () => this.saveCurrentPage());
      document.getElementById('quick-add').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') this.addManualUrl();
      });
      document.getElementById('folder-filter').addEventListener('change', (e) => {
        this.currentFilter.folder = e.target.value;
        this.render();
      });
      document.getElementById('status-filter').addEventListener('change', (e) => {
        this.currentFilter.status = e.target.value;
        this.render();
      });
      document.getElementById('toggle-favorites').addEventListener('click', (e) => {
        this.currentFilter.favorites = !this.currentFilter.favorites;
        const btn = e.currentTarget;
        if (this.currentFilter.favorites) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
        this.render();
      });
      document.getElementById('open-options').addEventListener('click', () => {
        chrome.runtime.openOptionsPage();
      });
    }
  
    async saveCurrentPage() {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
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
        estimatedReadTime: this.estimateReadTime(tab.url),
        tags: []
      };
  
      this.items.unshift(item);
      await this.saveData();
      this.render();
      
      // Show success feedback
      const btn = document.getElementById('save-current');
      const originalText = btn.textContent;
      btn.textContent = '✓ Saved Successfully!';
      btn.style.background = '#10b981';
      setTimeout(() => {
        btn.textContent = originalText;
        btn.style.background = '';
      }, 2000);
    }
  
    async addManualUrl() {
      const input = document.getElementById('quick-add');
      const url = input.value.trim();
      
      if (!url) return;
      
      try {
        new URL(url);
        
        const item = {
          id: Date.now(),
          title: url,
          url: url,
          domain: new URL(url).hostname,
          favicon: '',
          folder: 'General',
          status: 'unread',
          favorite: false,
          addedAt: new Date().toISOString(),
          readProgress: 0,
          estimatedReadTime: this.estimateReadTime(url),
          tags: []
        };
  
        this.items.unshift(item);
        await this.saveData();
        this.render();
        input.value = '';
      } catch (e) {
        alert('Please enter a valid URL');
      }
    }
  
    estimateReadTime(url) {
      // Simple estimation based on URL patterns
      if (url.includes('medium.com') || url.includes('blog')) return '5-7 min';
      if (url.includes('news')) return '3-5 min';
      if (url.includes('github')) return '10-15 min';
      return '5-10 min';
    }
  
    render() {
      this.renderStats();
      this.renderFolders();
      this.renderItems();
    }
  
    renderStats() {
      const total = this.items.length;
      const completed = this.items.filter(item => item.status === 'completed').length;
      const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
      
      document.getElementById('total-items').textContent = total;
      document.getElementById('completed-count').textContent = completed;
      document.getElementById('read-progress').textContent = `${percentage}%`;
    }
  
    renderFolders() {
      const select = document.getElementById('folder-filter');
      const currentValue = this.currentFilter.folder; // Save current selection
      
      select.innerHTML = '<option value="">All Folders</option>';
      
      this.folders.forEach(folder => {
        const option = document.createElement('option');
        option.value = folder;
        option.textContent = `${folder} (${this.getFolderCount(folder)})`;
        select.appendChild(option);
      });
      
      // Restore the selected value
      select.value = currentValue;
    }
  
    getFolderCount(folder) {
      return this.items.filter(item => item.folder === folder).length;
    }
  
    renderItems() {
      const container = document.getElementById('items-list');
      const emptyState = document.getElementById('empty-state');
      
      let filteredItems = this.filterItems();
      
      if (filteredItems.length === 0) {
        container.style.display = 'none';
        emptyState.style.display = 'block';
        return;
      }
      
      container.style.display = 'block';
      emptyState.style.display = 'none';
      
      container.innerHTML = '';
      
      filteredItems.forEach(item => {
        const itemEl = this.createItemElement(item);
        container.appendChild(itemEl);
      });
    }
  
    filterItems() {
      return this.items.filter(item => {
        if (this.currentFilter.folder && item.folder !== this.currentFilter.folder) return false;
        if (this.currentFilter.status && item.status !== this.currentFilter.status) return false;
        if (this.currentFilter.favorites && !item.favorite) return false;
        return true;
      });
    }
  
    createItemElement(item) {
      const div = document.createElement('div');
      div.className = 'item';
      div.innerHTML = `
        <div class="item-header">
          <div class="item-title">${item.title}</div>
          <div class="item-actions">
            <button class="btn-favorite" data-id="${item.id}" title="Toggle Favorite">
              ${item.favorite ? '⭐' : '☆'}
            </button>
            <button class="btn-delete" data-id="${item.id}" title="Delete">🗑️</button>
          </div>
        </div>
        <div class="item-meta">
          <span class="item-domain">${item.domain}</span>
          <div class="item-badges">
            <button class="item-folder" data-id="${item.id}" title="Change folder">
              📁 ${item.folder}
            </button>
            <span class="item-status status-${item.status}">${item.status}</span>
          </div>
        </div>
        ${item.readProgress > 0 ? `
          <div class="reading-progress">
            <div class="reading-progress-bar" style="width: ${item.readProgress}%"></div>
          </div>
        ` : ''}
      `;
      
      // Add event listeners for buttons
      const favoriteBtn = div.querySelector('.btn-favorite');
      const deleteBtn = div.querySelector('.btn-delete');
      const folderBtn = div.querySelector('.item-folder');
      
      favoriteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleFavorite(item.id);
      });
      
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.deleteItem(item.id);
      });
      
      folderBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.showFolderModal(item.id, item.folder);
      });
      
      div.addEventListener('click', (e) => {
        if (!e.target.closest('.item-actions') && !e.target.closest('.item-folder')) {
          this.openItem(item);
        }
      });
      
      return div;
    }
  
    async toggleFavorite(id) {
      const item = this.items.find(i => i.id == id);
      if (item) {
        item.favorite = !item.favorite;
        await this.saveData();
        this.render();
      }
    }
  
    async deleteItem(id) {
      if (confirm('Are you sure you want to delete this item?')) {
        this.items = this.items.filter(i => i.id != id);
        await this.saveData();
        this.render();
      }
    }
  
    async openItem(item) {
      // Open the URL in a new tab
      chrome.tabs.create({ url: item.url });
    }
  
    showFolderModal(itemId, currentFolder) {
      // Create modal if it doesn't exist
      let modal = document.getElementById('folder-modal');
      
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'folder-modal';
        modal.className = 'folder-modal';
        document.body.appendChild(modal);
        
        // Close modal when clicking outside
        modal.addEventListener('click', (e) => {
          if (e.target === modal) {
            modal.classList.remove('active');
          }
        });
      }
      
      // Build folder options
      const folderOptions = this.folders.map(folder => {
        const isSelected = folder === currentFolder;
        return `
          <div class="folder-option ${isSelected ? 'selected' : ''}" data-folder="${folder}">
            <span class="folder-option-icon">📁</span>
            <span>${folder}</span>
            ${isSelected ? '<span style="margin-left: auto;">✓</span>' : ''}
          </div>
        `;
      }).join('');
      
      modal.innerHTML = `
        <div class="folder-modal-content">
          <div class="folder-modal-header">Change Folder</div>
          ${folderOptions}
        </div>
      `;
      
      // Add click handlers for folder options
      modal.querySelectorAll('.folder-option').forEach(option => {
        option.addEventListener('click', async () => {
          const newFolder = option.dataset.folder;
          await this.changeFolderForItem(itemId, newFolder);
          modal.classList.remove('active');
        });
      });
      
      // Show modal
      modal.classList.add('active');
    }
  
    async changeFolderForItem(itemId, newFolder) {
      const item = this.items.find(i => i.id == itemId);
      if (item) {
        item.folder = newFolder;
        await this.saveData();
        this.render();
      }
    }
  }
  
  // Initialize the extension
  const readManager = new ReadManager();