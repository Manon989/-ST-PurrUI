const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2] || process.cwd());
const file = path.join(root, 'public/scripts/power-user.js');
const backup = file + '.purr-bridge.bak';
const anchor = 'let themes = [];';
const bridge = `
/** Optional Purr UI bridge: forget a theme only after successful server deletion. */
export function purrForgetDeletedTheme(name) {
    if (typeof name !== 'string' || !name || power_user.theme === name) return false;
    const index = themes.findIndex(theme => theme.name === name);
    if (index !== -1) themes.splice(index, 1);
    return true;
}
`;
const original = fs.readFileSync(file, 'utf8');
function atomicWrite(content) {
    const temp = file + '.purr-bridge-' + process.pid + '.tmp';
    try {
        fs.writeFileSync(temp, content, { flag: 'wx', mode: fs.statSync(file).mode });
        fs.renameSync(temp, file);
    } finally {
        if (fs.existsSync(temp)) fs.unlinkSync(temp);
    }
}
if (process.argv.includes('--undo')) {
    if (!fs.existsSync(backup)) throw Error('Backup not found.');
    const before = fs.readFileSync(backup, 'utf8');
    if (original !== before.replace(anchor, anchor + bridge)) throw Error('Source has changed; refusing to overwrite newer code.');
    atomicWrite(before);
    fs.unlinkSync(backup);
    console.log('Purr UI bridge removed. Reload SillyTavern.');
} else {
    if (original.includes(bridge)) { console.log('Bridge already installed.'); process.exit(0); }
    if (original.includes('purrForgetDeletedTheme') || original.split(anchor).length !== 2 || !original.includes('async function deleteTheme()') || !original.includes('themes.splice(themeIndex, 1)')) throw Error('Unsupported source layout. No changes made.');
    if (fs.existsSync(backup)) throw Error('An existing backup was found; no changes made.');
    fs.copyFileSync(file, backup, fs.constants.COPYFILE_EXCL);
    atomicWrite(original.replace(anchor, anchor + bridge));
    console.log('Purr UI bridge installed. Backup: ' + backup + '. Reload SillyTavern once.');
}
