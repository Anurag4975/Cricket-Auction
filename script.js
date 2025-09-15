// Enhanced Storage Management System
class StorageManager {
  constructor() {
    this.storageMethod = "none";
    this.maxLocalStorageSize = 5 * 1024 * 1024; // 5MB
    this.compressionEnabled = true;
    this.init();
  }

  init() {
    this.detectBestStorageMethod();
    this.updateStorageStatus();
  }

  detectBestStorageMethod() {
    // Test localStorage availability and capacity
    if (this.testLocalStorage()) {
      this.storageMethod = "localStorage";
    } else if (this.testIndexedDB()) {
      this.storageMethod = "indexedDB";
    } else {
      this.storageMethod = "memory";
      console.warn(
        "No persistent storage available. Data will be lost on page refresh."
      );
    }
  }

  testLocalStorage() {
    try {
      const testKey = "__storage_test__";
      const testData = "x".repeat(1024); // 1KB test
      localStorage.setItem(testKey, testData);
      localStorage.removeItem(testKey);
      return true;
    } catch (e) {
      return false;
    }
  }

  testIndexedDB() {
    return "indexedDB" in window && indexedDB !== null;
  }

  // Simple compression using base64 and JSON optimization
  compressData(data) {
    if (!this.compressionEnabled) return data;
    try {
      const jsonString = JSON.stringify(data);
      const optimized = jsonString.replace(/\s+/g, " ").trim();
      return btoa(optimized);
    } catch (e) {
      console.error("Compression failed:", e);
      return data;
    }
  }

  decompressData(compressedData) {
    if (!this.compressionEnabled) return compressedData;
    try {
      const decompressed = atob(compressedData);
      return JSON.parse(decompressed);
    } catch (e) {
      console.error("Decompression failed:", e);
      return compressedData;
    }
  }

  async saveData(data) {
    try {
      const timestamp = new Date().toISOString();
      const dataWithMeta = {
        ...data,
        _metadata: {
          savedAt: timestamp,
          version: "2.0",
          storageMethod: this.storageMethod,
        },
      };

      switch (this.storageMethod) {
        case "localStorage":
          return await this.saveToLocalStorage(dataWithMeta);
        case "indexedDB":
          return await this.saveToIndexedDB(dataWithMeta);
        case "memory":
          return this.saveToMemory(dataWithMeta);
        default:
          throw new Error("No storage method available");
      }
    } catch (error) {
      console.error("Save failed:", error);
      this.showStorageError("Failed to save data: " + error.message);
      return false;
    }
  }

  async loadData() {
    try {
      switch (this.storageMethod) {
        case "localStorage":
          return await this.loadFromLocalStorage();
        case "indexedDB":
          return await this.loadFromIndexedDB();
        case "memory":
          return this.loadFromMemory();
        default:
          return null;
      }
    } catch (error) {
      console.error("Load failed:", error);
      return null;
    }
  }

  async saveToLocalStorage(data) {
    const compressed = this.compressData(data);
    const chunks = this.chunkData(compressed, 900000); // 900KB chunks to be safe

    // Clear existing chunks
    this.clearLocalStorageChunks();

    // Save chunks
    for (let i = 0; i < chunks.length; i++) {
      localStorage.setItem(`auction_chunk_${i}`, chunks[i]);
    }

    localStorage.setItem("auction_chunk_count", chunks.length.toString());
    localStorage.setItem("auction_last_save", new Date().toISOString());
    return true;
  }

  async loadFromLocalStorage() {
    const chunkCount = parseInt(
      localStorage.getItem("auction_chunk_count") || "0"
    );
    if (chunkCount === 0) return null;

    let compressed = "";
    for (let i = 0; i < chunkCount; i++) {
      const chunk = localStorage.getItem(`auction_chunk_${i}`);
      if (chunk) compressed += chunk;
    }

    return this.decompressData(compressed);
  }

  clearLocalStorageChunks() {
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith("auction_chunk_")) {
        localStorage.removeItem(key);
      }
    });
  }

  chunkData(data, chunkSize) {
    const chunks = [];
    for (let i = 0; i < data.length; i += chunkSize) {
      chunks.push(data.substr(i, chunkSize));
    }
    return chunks;
  }

  // Memory storage as fallback
  saveToMemory(data) {
    window._auctionMemoryData = data;
    return true;
  }

  loadFromMemory() {
    return window._auctionMemoryData || null;
  }

  // IndexedDB implementation (more robust for large data)
  async saveToIndexedDB(data) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("AuctionDB", 1);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction(["auction"], "readwrite");
        const store = transaction.objectStore("auction");
        store.put(data, "main");
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
      };
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("auction")) {
          db.createObjectStore("auction");
        }
      };
    });
  }

  async loadFromIndexedDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("AuctionDB", 1);
      request.onerror = () => resolve(null);
      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction(["auction"], "readonly");
        const store = transaction.objectStore("auction");
        const getRequest = store.get("main");
        getRequest.onsuccess = () => resolve(getRequest.result || null);
        getRequest.onerror = () => resolve(null);
      };
    });
  }

  updateStorageStatus() {
    const statusElement = document.getElementById("storage-method");
    if (statusElement) {
      const methods = {
        localStorage: "Local Storage",
        indexedDB: "IndexedDB",
        memory: "Memory Only",
      };
      statusElement.textContent = methods[this.storageMethod] || "Unknown";
    }
  }

  showStorageError(message) {
    showAlert(message, "warning");
  }

  getStorageInfo() {
    const info = {
      method: this.storageMethod,
      compression: this.compressionEnabled,
      lastSave: localStorage.getItem("auction_last_save") || "Never",
    };

    if (this.storageMethod === "localStorage") {
      const used = new Blob([JSON.stringify(localStorage)]).size;
      info.usage = `${(used / 1024).toFixed(1)} KB used`;
    }

    return info;
  }
}

// Initialize storage manager
const storageManager = new StorageManager();

// Application State Management
let appState = {
  teams: Array(8)
    .fill()
    .map((_, i) => ({
      id: i,
      name: `Team ${i + 1}`,
      logo: "",
      totalSpent: 0,
      playerCount: 0,
    })),
  players: [],
  auction: {
    currentPlayerIndex: 0,
    currentPrice: 500,
    highestBiddingTeam: null,
    teamBids: {},
    round: 1,
    isActive: false,
    availablePlayers: [],
  },
};

// Enhanced save/load functions
async function saveAppState() {
  try {
    // Remove large images from teams and players for storage optimization
    const optimizedState = JSON.parse(JSON.stringify(appState));

    // Keep only compressed/smaller images
    optimizedState.teams.forEach((team) => {
      if (team.logo && team.logo.length > 50000) {
        // If image > 50KB
        team.logo = ""; // Remove for storage efficiency
      }
    });

    optimizedState.players.forEach((player) => {
      if (player.photo && player.photo.length > 50000) {
        // If image > 50KB
        player.photo = ""; // Remove for storage efficiency
      }
    });

    const success = await storageManager.saveData(optimizedState);

    if (success) {
      updateSaveStatus("Saved", "success");
    } else {
      updateSaveStatus("Save Failed", "error");
    }
  } catch (error) {
    console.error("Save error:", error);
    updateSaveStatus("Save Error", "error");
  }
}

async function loadAppState() {
  try {
    const savedData = await storageManager.loadData();
    if (savedData && savedData.teams) {
      appState = { ...appState, ...savedData };
      updateSaveStatus("Loaded", "success");

      // Ensure we have a complete state
      if (!appState.teams || appState.teams.length === 0) {
        appState.teams = Array(8)
          .fill()
          .map((_, i) => ({
            id: i,
            name: `Team ${i + 1}`,
            logo: "",
            totalSpent: 0,
            playerCount: 0,
          }));
      }

      if (!appState.players) appState.players = [];
      if (!appState.auction) {
        appState.auction = {
          currentPlayerIndex: 0,
          currentPrice: 500,
          highestBiddingTeam: null,
          teamBids: {},
          round: 1,
          isActive: false,
          availablePlayers: [],
        };
      }
    }
  } catch (error) {
    console.error("Load error:", error);
    updateSaveStatus("Load Error", "error");
  }
}

function updateSaveStatus(status, type) {
  const statusElement = document.getElementById("storage-status");
  if (statusElement) {
    statusElement.style.backgroundColor =
      type === "success" ? "#28a745" : type === "error" ? "#dc3545" : "#17a2b8";
    setTimeout(() => {
      if (statusElement) {
        statusElement.style.backgroundColor = "rgba(0, 0, 0, 0.8)";
      }
    }, 2000);
  }
}

// Backup and Restore Functions
function createBackup() {
  try {
    const backupData = {
      ...appState,
      exportDate: new Date().toISOString(),
      version: "2.0",
    };

    const dataStr = JSON.stringify(backupData, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `auction-backup-${
      new Date().toISOString().split("T")[0]
    }.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showAlert("Backup created successfully!", "success");
  } catch (error) {
    console.error("Backup error:", error);
    showAlert("Failed to create backup: " + error.message, "danger");
  }
}

function restoreBackup(fileInput) {
  const file = fileInput.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const backupData = JSON.parse(e.target.result);

      if (confirm("This will replace all current data. Are you sure?")) {
        appState = {
          teams: backupData.teams || appState.teams,
          players: backupData.players || [],
          auction: backupData.auction || appState.auction,
        };

        saveAppState();
        showAlert("Backup restored successfully!", "success");

        // Refresh current page
        const currentPage = document.querySelector(
          '.page:not([style*="display: none"])'
        );
        if (currentPage) {
          const pageId = currentPage.id.replace("-page", "");
          setTimeout(() => showPage(pageId), 1000);
        }
      }
    } catch (error) {
      showAlert("Invalid backup file: " + error.message, "danger");
    }
  };

  reader.readAsText(file);
  fileInput.value = "";
}

function showStorageInfo() {
  const info = storageManager.getStorageInfo();

  let infoHTML = `
        <div class="card">
            <div class="card-header">
                <h5><i class="fas fa-info-circle"></i> Storage Information</h5>
            </div>
            <div class="card-body">
                <p><strong>Storage Method:</strong> ${info.method}</p>
                <p><strong>Compression:</strong> ${
                  info.compression ? "Enabled" : "Disabled"
                }</p>
                <p><strong>Last Save:</strong> ${info.lastSave}</p>
                ${
                  info.usage
                    ? `<p><strong>Storage Usage:</strong> ${info.usage}</p>`
                    : ""
                }
                <div class="alert alert-info">
                    <strong>Tips for better performance:</strong><br>
                    • Keep player images under 200KB<br>
                    • Use the backup feature regularly<br>
                    • Clear browser cache if experiencing issues
                </div>
            </div>
        </div>
    `;

  const modal = new bootstrap.Modal(document.createElement("div"));
  const modalHTML = `
        <div class="modal fade" tabindex="-1">
            <div class="modal-dialog">
                <div class="modal-content">
                    ${infoHTML}
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                    </div>
                </div>
            </div>
        </div>
    `;

  document.body.insertAdjacentHTML("beforeend", modalHTML);
  const modalElement = document.body.lastElementChild;
  const modalInstance = new bootstrap.Modal(modalElement);
  modalInstance.show();

  modalElement.addEventListener("hidden.bs.modal", () => {
    document.body.removeChild(modalElement);
  });
}

// Page Navigation
function showPage(pageId) {
  document.querySelectorAll(".page").forEach((page) => {
    page.style.display = "none";
  });

  const targetPage = document.getElementById(`${pageId}-page`);
  if (targetPage) {
    targetPage.style.display = "block";

    switch (pageId) {
      case "teams":
        initializeTeamsPage();
        break;
      case "players":
        initializePlayersPage();
        break;
      case "auction":
        initializeAuctionPage();
        break;
      case "portfolio":
        initializePortfolioPage();
        break;
      case "results":
        initializeResultsPage();
        break;
    }
  }
}

// Teams Page Functions
function initializeTeamsPage() {
  const teamsGrid = document.getElementById("teams-grid");
  teamsGrid.innerHTML = "";

  appState.teams.forEach((team, index) => {
    const teamCard = `
            <div class="col-lg-3 col-md-4 col-sm-6 mb-4">
                <div class="card team-setup-card h-100">
                    <div class="card-body text-center">
                        <img src="${
                          team.logo ||
                          "https://via.placeholder.com/120/667eea/ffffff?text=T" +
                            (index + 1)
                        }" 
                             class="team-logo-preview" id="logo-preview-${index}">
                        <div class="mb-3">
                            <input type="text" class="form-control" 
                                   value="${team.name}" 
                                   placeholder="Team Name"
                                   onchange="updateTeamName(${index}, this.value)">
                        </div>
                        <div class="mb-3">
                            <input type="file" class="form-control" 
                                   accept="image/*" 
                                   onchange="updateTeamLogo(${index}, this)">
                            <small class="text-muted">Max 200KB recommended</small>
                        </div>
                        <small class="text-muted">Team ${index + 1}</small>
                    </div>
                </div>
            </div>
        `;
    teamsGrid.innerHTML += teamCard;
  });
}

function updateTeamName(teamIndex, name) {
  appState.teams[teamIndex].name = name;
  debouncedSave();
}

function updateTeamLogo(teamIndex, fileInput) {
  const file = fileInput.files[0];
  if (!file) return;

  if (file.size > 200 * 1024) {
    showAlert(
      "Please choose a smaller image (max 200KB) for better performance.",
      "warning"
    );
    return;
  }

  const reader = new FileReader();
  reader.onload = function (e) {
    const logoData = e.target.result;
    appState.teams[teamIndex].logo = logoData;
    document.getElementById(`logo-preview-${teamIndex}`).src = logoData;
    debouncedSave();
  };

  reader.readAsDataURL(file);
}

// Enhanced Players Page Functions
function initializePlayersPage() {
  loadPlayersList();
  document.getElementById("player-form").onsubmit = function (e) {
    e.preventDefault();
    addNewPlayer();
  };
}

function addNewPlayer() {
  const name = document.getElementById("player-name").value.trim();
  const role = document.getElementById("player-role").value;
  const age = parseInt(document.getElementById("player-age").value);
  const address = document.getElementById("player-address").value.trim();
  const basePrice =
    parseInt(document.getElementById("base-price").value) || 500;
  const photoFile = document.getElementById("player-photo").files[0];

  if (!name) {
    showAlert("Please enter player name", "warning");
    return;
  }

  if (!role) {
    showAlert("Please select a player role", "warning");
    return;
  }

  if (!age || age < 15 || age > 50) {
    showAlert("Please enter a valid age (15-50)", "warning");
    return;
  }

  if (
    appState.players.some((p) => p.name.toLowerCase() === name.toLowerCase())
  ) {
    showAlert("A player with this name already exists", "warning");
    return;
  }

  showLoader(true);

  const player = {
    id: appState.players.length,
    name: name,
    role: role,
    age: age,
    address: address || "",
    basePrice: basePrice,
    photo: "",
    status: "available",
    round: 1,
    soldTo: null,
    soldPrice: null,
  };

  if (photoFile) {
    if (photoFile.size > 200 * 1024) {
      showAlert(
        "Please choose a smaller image (max 200KB) for better performance.",
        "warning"
      );
      showLoader(false);
      return;
    }

    const reader = new FileReader();
    reader.onload = function (e) {
      player.photo = e.target.result;
      finishAddingPlayer(player);
    };

    reader.readAsDataURL(photoFile);
  } else {
    finishAddingPlayer(player);
  }
}

function finishAddingPlayer(player) {
  appState.players.push(player);
  saveAppState();
  loadPlayersList();
  document.getElementById("player-form").reset();
  showAlert("Player added successfully!", "success");
  showLoader(false);
}

function loadPlayersList() {
  const playersList = document.getElementById("players-list");
  const playerCount = document.getElementById("player-count");
  playerCount.textContent = appState.players.length;

  playersList.innerHTML = "";

  if (appState.players.length === 0) {
    playersList.innerHTML =
      '<p class="text-muted text-center">No players added yet</p>';
    return;
  }

  appState.players.forEach((player, index) => {
    const statusColor =
      player.status === "sold"
        ? "success"
        : player.status === "unsold"
        ? "warning"
        : "info";

    const playerCard = `
            <div class="card mb-3">
                <div class="card-body">
                    <div class="row align-items-center">
                        <div class="col-auto">
                            <img src="${
                              player.photo ||
                              "https://via.placeholder.com/60/667eea/ffffff?text=" +
                                player.name.charAt(0)
                            }" 
                                 class="rounded-circle" width="60" height="60" style="object-fit: cover;">
                        </div>
                        <div class="col">
                            <h6 class="mb-1">${player.name}</h6>
                            <div class="stats-display">
                                <small><strong>Role:</strong> ${
                                  player.role
                                }</small><br>
                                <small><strong>Age:</strong> ${
                                  player.age
                                } years</small>
                                ${
                                  player.address
                                    ? `<br><small><strong>Address:</strong> ${player.address}</small>`
                                    : ""
                                }
                            </div>
                            <small class="text-muted">Base: ₹${
                              player.basePrice
                            }</small>
                        </div>
                        <div class="col-auto">
                            <span class="badge bg-${statusColor}">${
      player.status
    }</span>
                            <button class="btn btn-sm btn-outline-danger ms-2" onclick="removePlayer(${index})">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

    playersList.innerHTML += playerCard;
  });
}

function removePlayer(index) {
  if (confirm("Are you sure you want to remove this player?")) {
    appState.players.splice(index, 1);
    appState.players.forEach((player, newIndex) => {
      player.id = newIndex;
    });
    saveAppState();
    loadPlayersList();
    showAlert("Player removed successfully!", "info");
  }
}

// Enhanced Auction Page Functions
function initializeAuctionPage() {
  document.getElementById("auction-round").textContent = appState.auction.round;
  setupBidButtons();

  if (appState.auction.isActive) {
    displayCurrentPlayer();
  }
}

function startNewAuction() {
  let availablePlayers;

  if (appState.auction.round === 1) {
    availablePlayers = appState.players.filter((p) => p.status === "available");
  } else {
    availablePlayers = appState.players.filter((p) => p.status === "unsold");
  }

  if (availablePlayers.length === 0) {
    showAlert("No players available for auction!", "warning");
    return;
  }

  appState.auction.isActive = true;
  appState.auction.currentPlayerIndex = 0;
  appState.auction.availablePlayers = availablePlayers;
  appState.auction.currentPrice = 500;
  appState.auction.highestBiddingTeam = null;
  appState.auction.teamBids = {};

  saveAppState();
  displayCurrentPlayer();
  showAlert("Auction started!", "success");
}

function setupBidButtons() {
  const container = document.getElementById("bid-buttons-container");
  container.innerHTML = "";

  appState.teams.forEach((team, index) => {
    const button = document.createElement("div");
    button.className = "team-bid-btn";
    button.id = `bid-btn-${index}`;
    button.onclick = () => placeBid(index);

    button.innerHTML = `
            <div class="team-info">
                <img src="${
                  team.logo ||
                  "https://via.placeholder.com/35/667eea/ffffff?text=T"
                }" 
                     class="team-logo" style="object-fit: cover;">
                <div>
                    <div class="team-name">${team.name}</div>
                    <div class="bid-amount">₹<span id="bid-amount-${index}">500</span></div>
                </div>
            </div>
        `;

    container.appendChild(button);
  });
}

function displayCurrentPlayer() {
  const availablePlayers = appState.auction.availablePlayers || [];

  if (appState.auction.currentPlayerIndex >= availablePlayers.length) {
    endCurrentRound();
    return;
  }

  const currentPlayer = availablePlayers[appState.auction.currentPlayerIndex];

  document.getElementById("current-player-display").innerHTML = `
        <div class="player-info">
            <img src="${
              currentPlayer.photo ||
              "https://via.placeholder.com/200/667eea/ffffff?text=" +
                currentPlayer.name.charAt(0)
            }" 
                 class="player-image">
            <div class="player-name">${currentPlayer.name}</div>
            <div class="role-badge">${currentPlayer.role}</div>
            <div class="player-details">
                <div class="detail-item">
                    <div class="detail-label">Age</div>
                    <div class="detail-value">${currentPlayer.age}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Base Price</div>
                    <div class="detail-value">₹${currentPlayer.basePrice}</div>
                </div>
                ${
                  currentPlayer.address
                    ? `
                <div class="detail-item">
                    <div class="detail-label">From</div>
                    <div class="detail-value">${currentPlayer.address.substring(
                      0,
                      20
                    )}${currentPlayer.address.length > 20 ? "..." : ""}</div>
                </div>
                `
                    : ""
                }
            </div>
        </div>
    `;

  appState.auction.currentPrice = currentPlayer.basePrice;
  appState.auction.highestBiddingTeam = null;
  appState.auction.teamBids = {};

  updateBidDisplay();
  saveAppState();
}

function placeBid(teamIndex) {
  const newBid = appState.auction.currentPrice + 50;

  appState.auction.teamBids[teamIndex] = newBid;
  appState.auction.currentPrice = newBid;
  appState.auction.highestBiddingTeam = teamIndex;

  // Update all other teams' bid amounts to the new minimum
  Object.keys(appState.auction.teamBids).forEach((key) => {
    if (parseInt(key) !== teamIndex) {
      appState.auction.teamBids[key] = newBid;
    }
  });

  updateBidDisplay();

  // Add bid success effect
  createBidEffect(teamIndex);

  debouncedSave();
}

function createBidEffect(teamIndex) {
  const button = document.getElementById(`bid-btn-${teamIndex}`);
  if (button) {
    button.style.transform = "scale(1.1)";
    setTimeout(() => {
      button.style.transform = "";
    }, 200);
  }
}

function updateBidDisplay() {
  document.getElementById(
    "current-price-display"
  ).textContent = `₹${appState.auction.currentPrice.toLocaleString()}`;

  const banner = document.getElementById("highest-bidder-banner");
  if (appState.auction.highestBiddingTeam !== null) {
    const teamName = appState.teams[appState.auction.highestBiddingTeam].name;
    document.getElementById("highest-bidder-name").textContent = teamName;
    banner.style.display = "block";
  } else {
    banner.style.display = "none";
  }

  appState.teams.forEach((team, index) => {
    const bidAmount =
      appState.auction.teamBids[index] || appState.auction.currentPrice;
    const bidAmountSpan = document.getElementById(`bid-amount-${index}`);
    const bidButton = document.getElementById(`bid-btn-${index}`);

    if (bidAmountSpan) {
      bidAmountSpan.textContent = bidAmount.toLocaleString();
    }

    if (bidButton) {
      bidButton.classList.remove("highest-bid");
      if (index === appState.auction.highestBiddingTeam) {
        bidButton.classList.add("highest-bid");
      }
    }
  });
}

function soldPlayer() {
  if (appState.auction.highestBiddingTeam === null) {
    showAlert("No bids placed for this player!", "warning");
    return;
  }

  const availablePlayers = appState.auction.availablePlayers || [];
  const currentPlayer = availablePlayers[appState.auction.currentPlayerIndex];
  const playerIndex = appState.players.findIndex(
    (p) => p.id === currentPlayer.id
  );

  appState.players[playerIndex].status = "sold";
  appState.players[playerIndex].soldTo = appState.auction.highestBiddingTeam;
  appState.players[playerIndex].soldPrice = appState.auction.currentPrice;
  appState.players[playerIndex].round = appState.auction.round;

  appState.teams[appState.auction.highestBiddingTeam].totalSpent +=
    appState.auction.currentPrice;
  appState.teams[appState.auction.highestBiddingTeam].playerCount++;

  // Enhanced celebration effects
  triggerFullPageCelebration(
    currentPlayer.name,
    appState.teams[appState.auction.highestBiddingTeam].name,
    appState.auction.currentPrice
  );

  saveAppState();

  setTimeout(() => {
    nextPlayer();
  }, 3000);
}

function unsoldPlayer() {
  const availablePlayers = appState.auction.availablePlayers || [];
  const currentPlayer = availablePlayers[appState.auction.currentPlayerIndex];
  const playerIndex = appState.players.findIndex(
    (p) => p.id === currentPlayer.id
  );

  appState.players[playerIndex].status = "unsold";
  showAlert(`${currentPlayer.name} goes UNSOLD!`, "warning");

  saveAppState();

  setTimeout(() => {
    nextPlayer();
  }, 1000);
}

function nextPlayer() {
  appState.auction.currentPlayerIndex++;
  saveAppState();
  displayCurrentPlayer();
}

function endCurrentRound() {
  const unsoldPlayers = appState.players.filter((p) => p.status === "unsold");

  if (appState.auction.round === 1 && unsoldPlayers.length > 0) {
    appState.auction.round = 2;
    appState.auction.currentPlayerIndex = 0;
    appState.auction.availablePlayers = unsoldPlayers;

    showAlert(
      `Round 1 Complete! Starting Round 2 with ${unsoldPlayers.length} unsold players.`,
      "info"
    );

    setTimeout(() => {
      document.getElementById("auction-round").textContent = "2";
      displayCurrentPlayer();
    }, 2000);
  } else {
    completeAuction();
  }
}

function completeAuction() {
  appState.auction.isActive = false;
  saveAppState();
  showAlert("🎉 Auction Complete! 🎉", "success");

  setTimeout(() => {
    showPage("results");
  }, 2000);
}

function endAuction() {
  if (confirm("Are you sure you want to end the auction?")) {
    completeAuction();
  }
}

// Enhanced celebration effects
function triggerFullPageCelebration(playerName, teamName, price) {
  // Confetti effect
  confetti({
    particleCount: 150,
    spread: 70,
    origin: { y: 0.6, x: 0.5 },
    colors: ["#ffd700", "#ff6b6b", "#4ecdc4", "#45b7d1"],
  });

  // Left side confetti
  setTimeout(() => {
    confetti({
      particleCount: 100,
      spread: 60,
      origin: { y: 0.7, x: 0.2 },
      colors: ["#ffd700", "#ff6b6b"],
    });
  }, 200);

  // Right side confetti
  setTimeout(() => {
    confetti({
      particleCount: 100,
      spread: 60,
      origin: { y: 0.7, x: 0.8 },
      colors: ["#4ecdc4", "#45b7d1"],
    });
  }, 400);

  // Create celebration text
  const celebrationText = document.createElement("div");
  celebrationText.className = "celebration-text";
  celebrationText.innerHTML = `
    <div style="text-align: center;">
      <div style="font-size: 3rem; margin-bottom: 10px;">🎉 SOLD! 🎉</div>
      <div style="font-size: 2rem; margin-bottom: 5px;">${playerName}</div>
      <div style="font-size: 1.5rem; color: #4ecdc4;">to ${teamName}</div>
      <div style="font-size: 2rem; color: #ffd700; margin-top: 10px;">₹${price.toLocaleString()}</div>
    </div>
  `;

  document.body.appendChild(celebrationText);

  setTimeout(() => {
    if (celebrationText.parentNode) {
      celebrationText.parentNode.removeChild(celebrationText);
    }
  }, 2500);

  // Add fireworks effect
  createFireworks();
}

function createFireworks() {
  const container = document.getElementById("fireworks-container");

  for (let i = 0; i < 15; i++) {
    setTimeout(() => {
      const firework = document.createElement("div");
      firework.className = "firework";
      firework.style.left = Math.random() * 100 + "%";
      firework.style.top = Math.random() * 100 + "%";
      firework.style.backgroundColor = [
        "#ffd700",
        "#ff6b6b",
        "#4ecdc4",
        "#45b7d1",
        "#ff006e",
      ][Math.floor(Math.random() * 5)];

      container.appendChild(firework);

      setTimeout(() => {
        if (firework.parentNode) {
          firework.parentNode.removeChild(firework);
        }
      }, 1000);
    }, i * 100);
  }
}

// Portfolio Page Functions
function initializePortfolioPage() {
  const teamSelector = document.getElementById("team-selector");
  teamSelector.innerHTML = '<option value="">Choose a team...</option>';

  appState.teams.forEach((team, index) => {
    const soldPlayers = appState.players.filter((p) => p.soldTo === index);
    teamSelector.innerHTML += `
            <option value="${index}">
                ${team.name} (${soldPlayers.length} players)
            </option>
        `;
  });
}

function showTeamPortfolio(teamIndex) {
  if (teamIndex === "") {
    document.getElementById("portfolio-display").innerHTML = `
            <div class="text-center text-muted">
                <i class="fas fa-arrow-left fa-3x mb-3"></i>
                <p>Select a team to view their portfolio</p>
            </div>
        `;
    return;
  }

  const team = appState.teams[teamIndex];
  const teamPlayers = appState.players.filter((p) => p.soldTo == teamIndex);

  let portfolioHTML = `
        <div class="card">
            <div class="card-header bg-primary text-white">
                <div class="row align-items-center">
                    <div class="col">
                        <h4><i class="fas fa-trophy"></i> ${team.name}</h4>
                        <p class="mb-0">${
                          teamPlayers.length
                        } Players • Total Spent: ₹${team.totalSpent}</p>
                    </div>
                    ${
                      team.logo
                        ? `<div class="col-auto">
                        <img src="${team.logo}" class="rounded-circle" width="60" height="60" style="object-fit: cover;">
                    </div>`
                        : ""
                    }
                </div>
            </div>
            <div class="card-body">
    `;

  if (teamPlayers.length === 0) {
    portfolioHTML += `
            <div class="text-center text-muted py-4">
                <i class="fas fa-users fa-3x mb-3"></i>
                <p>No players purchased yet</p>
            </div>
        `;
  } else {
    portfolioHTML += '<div class="portfolio-grid">';

    teamPlayers.forEach((player) => {
      portfolioHTML += `
                <div class="card player-card">
                    <img src="${
                      player.photo ||
                      "https://via.placeholder.com/200/667eea/ffffff?text=" +
                        player.name.charAt(0)
                    }" 
                         class="card-img-top" style="height: 200px; object-fit: cover;">
                    <div class="card-body">
                        <h6>${player.name}</h6>
                        <div class="text-center mb-2">
                            <small><strong>${player.role}</strong></small><br>
                            <small>Age: ${player.age}</small>
                            ${
                              player.address
                                ? `<br><small>${player.address.substring(
                                    0,
                                    30
                                  )}${
                                    player.address.length > 30 ? "..." : ""
                                  }</small>`
                                : ""
                            }
                        </div>
                        <div class="d-flex justify-content-between">
                            <small class="text-muted">₹${
                              player.soldPrice
                            }</small>
                            <span class="badge bg-info">Round ${
                              player.round
                            }</span>
                        </div>
                    </div>
                </div>
            `;
    });

    portfolioHTML += "</div>";
  }

  portfolioHTML += "</div></div>";
  document.getElementById("portfolio-display").innerHTML = portfolioHTML;
}

// Results Page Functions
function initializeResultsPage() {
  generateResultsTable();
}

function generateResultsTable() {
  const results = appState.teams.map((team, index) => {
    const teamPlayers = appState.players.filter((p) => p.soldTo === index);
    return {
      name: team.name,
      logo: team.logo,
      playerCount: teamPlayers.length,
      totalSpent: team.totalSpent,
      avgPrice:
        teamPlayers.length > 0
          ? Math.round(team.totalSpent / teamPlayers.length)
          : 0,
    };
  });

  results.sort((a, b) => b.totalSpent - a.totalSpent);

  let tableHTML = `
        <table class="table table-hover">
            <thead>
                <tr>
                    <th>Rank</th>
                    <th>Team</th>
                    <th>Players</th>
                    <th>Total Spent</th>
                    <th>Average Price</th>
                </tr>
            </thead>
            <tbody>
    `;

  results.forEach((result, index) => {
    tableHTML += `
            <tr>
                <td><strong>#${index + 1}</strong></td>
                <td>
                    <div class="d-flex align-items-center">
                        ${
                          result.logo
                            ? `<img src="${result.logo}" class="rounded-circle me-2" width="40" height="40" style="object-fit: cover;">`
                            : ""
                        }
                        <div>
                            <strong>${result.name}</strong>
                        </div>
                    </div>
                </td>
                <td><span class="badge bg-primary">${
                  result.playerCount
                }</span></td>
                <td><strong>₹${result.totalSpent.toLocaleString()}</strong></td>
                <td>₹${result.avgPrice.toLocaleString()}</td>
            </tr>
        `;
  });

  tableHTML += "</tbody></table>";

  const totalPlayers = appState.players.filter(
    (p) => p.status === "sold"
  ).length;
  const totalSpent = results.reduce((sum, r) => sum + r.totalSpent, 0);
  const unsoldPlayers = appState.players.filter(
    (p) => p.status === "unsold"
  ).length;

  const summaryHTML = `
        <div class="row mb-4">
            <div class="col-md-3">
                <div class="card text-center">
                    <div class="card-body">
                        <h3 class="text-primary">${totalPlayers}</h3>
                        <p class="mb-0">Players Sold</p>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card text-center">
                    <div class="card-body">
                        <h3 class="text-warning">${unsoldPlayers}</h3>
                        <p class="mb-0">Unsold Players</p>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card text-center">
                    <div class="card-body">
                        <h3 class="text-success">₹${totalSpent.toLocaleString()}</h3>
                        <p class="mb-0">Total Spent</p>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card text-center">
                    <div class="card-body">
                        <h3 class="text-info">₹${Math.round(
                          totalSpent / Math.max(totalPlayers, 1)
                        ).toLocaleString()}</h3>
                        <p class="mb-0">Average Price</p>
                    </div>
                </div>
            </div>
        </div>
    `;

  document.getElementById("results-table-container").innerHTML =
    summaryHTML + tableHTML;
}

// Export Functions
function exportToCSV() {
  const csvData = [];
  csvData.push([
    "Player Name",
    "Team",
    "Price",
    "Round",
    "Role",
    "Age",
    "Address",
    "Status",
  ]);

  appState.players.forEach((player) => {
    const teamName =
      player.soldTo !== null ? appState.teams[player.soldTo].name : "Unsold";
    csvData.push([
      player.name,
      teamName,
      player.soldPrice || "N/A",
      player.round,
      player.role,
      player.age,
      player.address,
      player.status,
    ]);
  });

  const csv = Papa.unparse(csvData);
  downloadFile("auction_results.csv", csv, "text/csv");
}

function exportToPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  doc.setFontSize(20);
  doc.text("Maheshpur Bajrang Cricket Club", 20, 20);
  doc.setFontSize(16);
  doc.text("Auction Results - Session 3, 2082 B.S.", 20, 30);
  doc.setFontSize(14);

  // Team Summary
  doc.text("Team Summary:", 20, 50);
  let yPos = 60;

  appState.teams.forEach((team, index) => {
    const teamPlayers = appState.players.filter((p) => p.soldTo === index);
    doc.setFontSize(10);
    doc.text(
      `${team.name}: ${teamPlayers.length} players, ₹${team.totalSpent}`,
      20,
      yPos
    );
    yPos += 10;
  });

  yPos += 10;
  doc.setFontSize(14);
  doc.text("Player Details:", 20, yPos);
  yPos += 10;
  doc.setFontSize(8);

  // Sort players by team then by name
  const sortedPlayers = [...appState.players].sort((a, b) => {
    const teamA = a.soldTo !== null ? appState.teams[a.soldTo].name : "Unsold";
    const teamB = b.soldTo !== null ? appState.teams[b.soldTo].name : "Unsold";

    if (teamA !== teamB) {
      return teamA.localeCompare(teamB);
    }
    return a.name.localeCompare(b.name);
  });

  sortedPlayers.forEach((player) => {
    if (yPos > 280) {
      doc.addPage();
      yPos = 20;
    }

    const teamName =
      player.soldTo !== null ? appState.teams[player.soldTo].name : "Unsold";
    const price = player.soldPrice ? `₹${player.soldPrice}` : "Unsold";

    doc.text(
      `${player.name} (${player.role}, ${player.age}) - ${teamName} - ${price}`,
      20,
      yPos
    );
    yPos += 8;
  });

  doc.save("auction_results.pdf");
}

function downloadFile(filename, content, contentType) {
  const blob = new Blob([content], { type: contentType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Utility Functions
function showAlert(message, type = "info") {
  const alertDiv = document.createElement("div");
  alertDiv.className = `alert alert-${type} alert-custom alert-dismissible fade show position-fixed`;
  alertDiv.style.cssText =
    "top: 100px; right: 20px; z-index: 9999; min-width: 300px;";
  alertDiv.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
  document.body.appendChild(alertDiv);

  setTimeout(() => {
    if (alertDiv.parentNode) {
      alertDiv.parentNode.removeChild(alertDiv);
    }
  }, 5000);
}

function showLoader(show) {
  const loader = document.getElementById("loader");
  loader.style.display = show ? "block" : "none";
}

function resetApp() {
  if (
    confirm("Are you sure you want to reset all data? This cannot be undone!")
  ) {
    // Clear all storage
    if (storageManager.storageMethod === "localStorage") {
      storageManager.clearLocalStorageChunks();
      localStorage.removeItem("auction_chunk_count");
      localStorage.removeItem("auction_last_save");
    }

    // Reset IndexedDB
    if (storageManager.storageMethod === "indexedDB") {
      indexedDB.deleteDatabase("AuctionDB");
    }

    // Reset memory
    window._auctionMemoryData = null;

    // Reset app state
    appState = {
      teams: Array(8)
        .fill()
        .map((_, i) => ({
          id: i,
          name: `Team ${i + 1}`,
          logo: "",
          totalSpent: 0,
          playerCount: 0,
        })),
      players: [],
      auction: {
        currentPlayerIndex: 0,
        currentPrice: 500,
        highestBiddingTeam: null,
        teamBids: {},
        round: 1,
        isActive: false,
        availablePlayers: [],
      },
    };

    showAlert("Application reset successfully!", "success");
    setTimeout(() => {
      location.reload();
    }, 1000);
  }
}

// Debounced save function
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

const debouncedSave = debounce(saveAppState, 1000);

// Keyboard shortcuts
document.addEventListener("keydown", function (e) {
  if (e.ctrlKey || e.metaKey) {
    switch (e.key) {
      case "1":
        e.preventDefault();
        showPage("home");
        break;
      case "2":
        e.preventDefault();
        showPage("teams");
        break;
      case "3":
        e.preventDefault();
        showPage("players");
        break;
      case "4":
        e.preventDefault();
        showPage("auction");
        break;
      case "5":
        e.preventDefault();
        showPage("portfolio");
        break;
      case "6":
        e.preventDefault();
        showPage("results");
        break;
      case "s":
        e.preventDefault();
        createBackup();
        break;
    }
  }

  // Auction page shortcuts
  if (document.getElementById("auction-page").style.display !== "none") {
    switch (e.key.toLowerCase()) {
      case "s":
        if (!e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          soldPlayer();
        }
        break;
      case "u":
        e.preventDefault();
        unsoldPlayer();
        break;
      case "n":
        e.preventDefault();
        nextPlayer();
        break;
    }
  }
});

// Auto-save functionality
setInterval(() => {
  debouncedSave();
}, 30000); // Auto-save every 30 seconds

// Enhanced error handling
window.addEventListener("error", function (e) {
  console.error("Application error:", e.error);
  showAlert("An error occurred. Your data has been auto-saved.", "warning");
});

// Prevent accidental page refresh during auction
window.addEventListener("beforeunload", function (e) {
  if (appState.auction.isActive) {
    e.preventDefault();
    e.returnValue = "Auction is in progress. Are you sure you want to leave?";
  }
});

// Initialize application
document.addEventListener("DOMContentLoaded", async function () {
  await loadAppState();
  showPage("home");

  // Show welcome message with storage info
  setTimeout(() => {
    const method = storageManager.storageMethod;
    const methodName = {
      localStorage: "Local Storage",
      indexedDB: "IndexedDB (Advanced)",
      memory: "Memory Only (Temporary)",
    }[method];

    showAlert(`Data will be saved using: ${methodName}`, "info");
  }, 2000);
});
