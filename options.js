class OptionsManager {
    constructor() {
      this.settings = {
        showFloatingButton: true,
        autoMarkReading: true,
        showNotifications: true,
        defaultFolder: 'General',
        dailyGoal: 5,
        weeklyGoal: 25
      };
      this.folders = [];
      this.init();
    }
  
    async init() {
      await this.loadSettings();
      await this.loadFolders();
      this.setupEventListeners();
      this.renderFolders();
    }
  
    async loadSettings() {
      const result = await chrome.storage.local.get(['settings']);
      if (result.settings) {
        this.settings = { ...this.settings, ...result.settings };
      }
      this.populateForm();
    }
  
    async loadFolders() {
      const result = await chrome.storage.local.get(['folders']);
      this.folders = result.folders || ['General', 'Work', 'Personal', 'Learning'];
    }
  
    populateForm() {
      document.getElementById('show-floating-button').checked = this.settings.showFloatingButton;
      document.getElementById('show-notifications').checked = this.settings.showNotifications;
      document.getElementById('default-folder').value = this.settings.defaultFolder;
      document.getElementById('daily-goal').value = this.settings.dailyGoal;
      document.getElementById('weekly-goal').value = this.settings.weeklyGoal;
    }
  
    setupEventListeners() {
      document.getElementById('save-settings').addEventListener('click', () => this.saveSettings());
      document.getElementById('add-folder').addEventListener('click', () => this.addFolder());
      document.getElementById('new-folder-name').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') this.addFolder();
      });
      document.getElementById('export-data').addEventListener('click', () => this.exportData());
      document.getElementById('import-data').addEventListener('click', () => {
        document.getElementById('import-file').click();
      });
      document.getElementById('import-file').addEventListener('change', (e) => this.importData(e));
      document.getElementById('clear-completed').addEventListener('click', () => this.clearCompleted());
      document.getElementById('clear-all').addEventListener('click', () => this.clearAll());
    }
  
    async saveSettings() {
      this.settings = {
        showFloatingButton: document.getElementById('show-floating-button').checked,
        showNotifications: document.getElementById('show-notifications').checked,
        defaultFolder: document.getElementById('default-folder').value,
        dailyGoal: parseInt(document.getElementById('daily-goal').value),
        weeklyGoal: parseInt(document.getElementById('weekly-goal').value)
      };
  
      await chrome.storage.local.set({ settings: this.settings });
      
      const status = document.getElementById('save-status');
      status.textContent = '✓ Settings saved successfully!';
      status.style.color = '#10b981';
      setTimeout(() => {
        status.textContent = '';
        status.style.color = '';
      }, 3000);
    }
  
    renderFolders() {
      const container = document.getElementById('folders-list');
      container.innerHTML = '';
      
      this.folders.forEach(folder => {
        const div = document.createElement('div');
        div.className = 'folder-item';
        div.innerHTML = `
          <span>${folder} (${this.getFolderCount(folder)} items)</span>
          ${folder !== 'General' ? `<button class="delete-folder" onclick="optionsManager.deleteFolder('${folder}')">×</button>` : ''}
        `;
        container.appendChild(div);
      });
    }
  
    getFolderCount(folder) {
      // This would need to be implemented with actual data
      return 0; // Placeholder
    }
  
    async addFolder() {
      const input = document.getElementById('new-folder-name');
      const name = input.value.trim();
      
      if (!name || this.folders.includes(name)) return;
      
      this.folders.push(name);
      await chrome.storage.local.set({ folders: this.folders });
      
      // Update default folder select
      const select = document.getElementById('default-folder');
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      select.appendChild(option);
      
      this.renderFolders();
      input.value = '';
    }
  
    async deleteFolder(folderName) {
      if (folderName === 'General') return;
      
      if (confirm(`Are you sure you want to delete "${folderName}" folder? Items in this folder will be moved to General.`)) {
        this.folders = this.folders.filter(f => f !== folderName);
        await chrome.storage.local.set({ folders: this.folders });
        
        // Move items to General folder
        const result = await chrome.storage.local.get(['readItems']);
        const items = result.readItems || [];
        items.forEach(item => {
          if (item.folder === folderName) item.folder = 'General';
        });
        await chrome.storage.local.set({ readItems: items });
        
        this.renderFolders();
      }
    }
  
    async exportData() {
      const result = await chrome.storage.local.get(['readItems', 'folders', 'settings']);
      const dataStr = JSON.stringify(result, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      
      const url = URL.createObjectURL(dataBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `read-manager-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  
    async importData(event) {
      const file = event.target.files[0];
      if (!file) return;
      
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        
        if (confirm('This will replace all your current data. Are you sure?')) {
          await chrome.storage.local.clear();
          await chrome.storage.local.set(data);
          alert('Data imported successfully!');
          location.reload();
        }
      } catch (error) {
        alert('Error importing data. Please check the file format.');
      }
    }
  
    async clearCompleted() {
      if (confirm('Are you sure you want to delete all completed items?')) {
        const result = await chrome.storage.local.get(['readItems']);
        const items = result.readItems || [];
        const activeItems = items.filter(item => item.status !== 'completed');
        await chrome.storage.local.set({ readItems: activeItems });
        alert('Completed items cleared!');
      }
    }
  
    async clearAll() {
      if (confirm('Are you sure you want to delete ALL data? This cannot be undone!')) {
        await chrome.storage.local.clear();
        alert('All data cleared!');
        location.reload();
      }
    }
  }
  
  const optionsManager = new OptionsManager();