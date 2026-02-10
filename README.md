# Happy CLI YOLO Patch

Fixes the `--yolo` flag in [Happy CLI](https://github.com/slopus/happy-cli) when using mobile remote control.

## The Problem

When you run `happy --yolo`, Happy correctly passes `--dangerously-skip-permissions` to Claude Code. However, when you send messages from the mobile app (Kingdom of Claudes), the app sends `permissionMode: "default"` with every message, which **overwrites** your yolo setting.

This causes permission prompts to appear even though you started with `--yolo`.

## The Fix

This patch:
1. Sets Happy's internal `permissionMode` to `bypassPermissions` when `--yolo` is used
2. Prevents mobile messages from downgrading the permission mode

## Installation

### Quick Install (Windows)

```bash
# Clone this repo
git clone https://github.com/Yehonatan-Bar/happy-patch.git
cd happy-patch

# Run the patch
node patch-happy-yolo.js

# Restart Happy daemon
happy daemon stop
happy daemon start
```

### Auto-Patch Wrapper (Recommended)

Set up the wrapper so patches are automatically applied after Happy updates:

```bash
# Windows - copy to your bin folder
mkdir %USERPROFILE%\bin
copy happy-yolo.cmd %USERPROFILE%\bin\
copy check-and-patch-happy.js %USERPROFILE%\bin\

# Add %USERPROFILE%\bin to your PATH
```

Then use `happy-yolo --yolo` instead of `happy --yolo`.

### Linux/macOS

```bash
# Copy wrapper scripts
mkdir -p ~/bin
cp happy-yolo ~/bin/
cp check-and-patch-happy.js ~/bin/
chmod +x ~/bin/happy-yolo

# Add to PATH (add to ~/.bashrc or ~/.zshrc)
export PATH="$PATH:$HOME/bin"
```

## Usage

```bash
# Apply patch manually
node patch-happy-yolo.js

# Restore original files
node patch-happy-yolo.js --restore

# Use wrapper (auto-patches before running)
happy-yolo --yolo

# Full permissions mode (recommended)
happy --yolo --permission-mode bypassPermissions
```

## How It Works

The patch modifies Happy's dist files to:

1. **Set permissionMode on startup** - When `--yolo` is parsed, also set `options.permissionMode = "bypassPermissions"`

2. **Prevent permission downgrade** - When a mobile message tries to set `permissionMode: "default"`, ignore it if current mode is `bypassPermissions`

## Files

| File | Description |
|------|-------------|
| `patch-happy-yolo.js` | Main patch script with `--restore` option |
| `check-and-patch-happy.js` | Silent auto-patcher for wrapper |
| `happy-yolo.cmd` | Windows CMD wrapper |
| `happy-yolo` | Bash wrapper for Git Bash/Linux/macOS |

## Notes

- Patches are applied to Happy's `dist` folder in npm global modules
- Backups are created automatically (`.backup` files)
- After Happy updates (`npm update -g happy-coder`), re-run the patch or use the wrapper
- Tested with Happy CLI v0.13.0

## Contributing

Found a bug or want to improve the patch? PRs welcome!

## License

MIT
