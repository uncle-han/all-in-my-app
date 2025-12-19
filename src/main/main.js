const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, shell } = require('electron');
const fs = require('fs');
const path = require('path');
// electron-is-dev v3 is ESM-only and cannot be required from CommonJS.
// Instead of importing it, use a small local check for development mode.
const isDev = (() => {
    // Respect explicit NODE_ENV when set
    if (process.env.NODE_ENV === 'development') return true;
    // Electron sets process.defaultApp when launched with `electron .`
    if (process.defaultApp) return true;
    // Check execPath for electron (covers common dev scenarios)
    if (/[\\/]electron[\\/]/i.test(process.execPath)) return true;
    return false;
})();

function createWindow() {
    const mainWindow = new BrowserWindow({
        width: 2000,
        height: 1000,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            enableRemoteModule: false,
            nodeIntegration: false
        }
    });
    // In development, load the dev server. In production (packaged app) load the built index.html
        // When packaged, main.js is usually under app.asar/src/main, so go up two levels to reach the app root
        let startUrl = isDev
            ? 'http://localhost:3000'
            : `file://${path.join(__dirname, '../../build/index.html')}`;

    mainWindow.loadURL(startUrl);

    // mainWindow.webContents.openDevTools({ mode: 'detach' });

    // Create Tray (system tray / taskbar area) using config
    try {
        createTray(mainWindow);
    } catch (e) {
        console.error('Failed to create tray:', e);
    }

    mainWindow.on('closed', () => {
        mainWindow.destroy();
    });

    mainWindow.on('error', () => {
        console.error('Main window is unresponsive');
    });
}

function resolveTrayConfig() {
    const cfgPath = path.join(__dirname, '..', 'config', 'tray.config.json');
    if (!fs.existsSync(cfgPath)) return null;
    try {
        return require(cfgPath);
    } catch (e) {
        console.error('Failed to load tray config:', e);
        return null;
    }
}

function handleTrayAction(item, mainWindow) {
    const action = item.action;
    switch (action) {
        case 'quit':
            app.quit();
            break;
        case 'relaunch':
            try {
                app.relaunch();
            } finally {
                app.exit(0);
            }
            break;
        case 'toggle-window':
            if (!mainWindow) return;
            if (mainWindow.isVisible && mainWindow.isVisible()) {
                mainWindow.hide();
            } else {
                mainWindow.show();
                try { mainWindow.focus(); } catch (e) {}
            }
            break;
        case 'open-url':
            if (item.url) shell.openExternal(item.url);
            break;
            case 'schedule-shutdown':
                if (item.minutes && typeof item.minutes === 'number') {
                    scheduleShutdown(item.minutes);
                }
                break;
            case 'cancel-shutdown':
                cancelScheduledShutdown();
                break;
        default:
                            console.log('Tray action not implemented:', action);
    }
}

// Shutdown scheduling
let shutdownTimer = null;
let shutdownAt = null;

function scheduleShutdown(minutes) {
    cancelScheduledShutdown();
    const ms = minutes * 60 * 1000;
    shutdownAt = Date.now() + ms;
    shutdownTimer = setTimeout(() => {
        performShutdown();
    }, ms);
    updateTrayTooltip();
}

function cancelScheduledShutdown() {
    if (shutdownTimer) {
        clearTimeout(shutdownTimer);
        shutdownTimer = null;
        shutdownAt = null;
        updateTrayTooltip();
    }
}

function updateTrayTooltip() {
    try {
        const tray = global.appTray;
        if (!tray) return;
        if (shutdownAt) {
            const minutesLeft = Math.ceil((shutdownAt - Date.now()) / 60000);
            tray.setToolTip(`Scheduled shutdown in ${minutesLeft} min`);
        } else {
            // restore default tooltip from config
            const cfg = resolveTrayConfig();
            if (cfg && cfg.tooltip) tray.setToolTip(cfg.tooltip);
        }
    } catch (e) {
        console.error('Failed to update tray tooltip', e);
    }
}

function performShutdown() {
    // Cross-platform shutdown commands
    const platform = process.platform;
    console.log('Performing shutdown for platform', platform);
    if (platform === 'win32') {
        // Windows: shutdown /s /t 0
        exec('shutdown /s /t 0', (err) => { if (err) console.error('Shutdown failed', err); });
    } else if (platform === 'darwin') {
        // macOS: sudo shutdown -h now  (needs privileges)
        exec('osascript -e "tell app \"System Events\" to shut down"', (err) => { if (err) console.error('Shutdown failed', err); });
    } else {
        // linux: systemctl poweroff OR shutdown -h now
        exec('shutdown -h now', (err) => {
            if (err) {
                // try systemctl
                exec('systemctl poweroff', (err2) => { if (err2) console.error('Shutdown failed', err2); });
            }
        });
    }
}

function createTray(mainWindow) {
    const cfg = resolveTrayConfig();
    if (!cfg) return;

    // cfg.icon is relative to src (we expect e.g. "main/icons/tray-icon.png")
    let iconPath = path.join(__dirname, '..', cfg.icon || 'main/icons/tray-icon.png');
    if (!fs.existsSync(iconPath)) {
        // try relative to src/main
        iconPath = path.join(__dirname, cfg.icon || 'icons/tray-icon.png');
    }

    let trayImage = null;
    if (fs.existsSync(iconPath)) {
        trayImage = nativeImage.createFromPath(iconPath);
    } else {
        trayImage = nativeImage.createEmpty();
    }

    const tray = new Tray(trayImage);
    if (cfg.tooltip) tray.setToolTip(cfg.tooltip);

    const buildMenuItem = (item) => {
        if (item.type === 'separator') return { type: 'separator' };
            if (item.type === 'submenu' && Array.isArray(item.menu)) {
                // On Windows the tray context menu sometimes doesn't expand nested submenus
                // as expected when shown via popUpContextMenu. Work around by making the
                // parent menu item open the submenu as a separate context menu on click.
                if (process.platform === 'win32') {
                    return {
                        label: item.label || 'submenu',
                        click: () => {
                            try {
                                const subTemplate = item.menu.map((mi) => {
                                    if (mi.type === 'separator') return { type: 'separator' };
                                    return {
                                        label: mi.label || 'item',
                                        click: () => handleTrayAction(mi, mainWindow)
                                    };
                                });
                                const subMenu = Menu.buildFromTemplate(subTemplate);
                                tray.popUpContextMenu(subMenu);
                            } catch (e) {
                                console.error('Failed to show submenu', e);
                            }
                        }
                    };
                }
                // Non-Windows: use native submenu
                return {
                    label: item.label || 'submenu',
                    submenu: item.menu.map(buildMenuItem)
                };
            }
            return {
                label: item.label || 'item',
                click: () => {
                    handleTrayAction(item, mainWindow);
                }
            };
    };

    const menuTemplate = (cfg.menu || []).map(buildMenuItem);
    const contextMenu = Menu.buildFromTemplate(menuTemplate);
    tray.setContextMenu(contextMenu);

    // left click shows menu (common behavior requested)
    tray.on('click', () => {
        try {
            tray.popUpContextMenu(contextMenu);
        } catch (e) {
            console.error('Failed to pop up tray menu', e);
        }
    });
}



app.on('ready', createWindow);

app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
    // Prevent default behavior
    event.preventDefault();
    // Log the certificate error details
    console.error(`Certificate error: ${error} for URL: ${url}`);
    // Here you can implement custom logic to decide whether to trust the certificate
    // For demonstration, we'll reject all invalid certificates
    callback(false);
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (mainWindow === null) {
        createWindow();
    }
});

// IPC communication example
ipcMain.on('some-event', (event, arg) => {
    // Handle the event from the renderer process
    console.log(arg);
    event.reply('some-reply', 'Response from main process');
});