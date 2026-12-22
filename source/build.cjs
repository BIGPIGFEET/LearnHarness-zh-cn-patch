const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { extractFile } = require('@electron/asar');

const installArg = process.argv[2];
if (!installArg) {
    throw new Error('Pass the directory of an original LearnHarness 0.9.3 Windows x64 installation.');
}

const installDir = path.resolve(installArg);
const originalArchive = path.join(installDir, 'resources', 'app.asar');
const app = JSON.parse(extractFile(originalArchive, 'package.json').toString('utf8'));
if (app.name !== 'learnharness' || app.version !== '0.9.3') {
    throw new Error('The input must be LearnHarness 0.9.3 Windows x64.');
}

const distDir = path.resolve(__dirname, '..', 'dist');
const buildDir = path.join(distDir, 'build');
fs.mkdirSync(buildDir, { recursive: true });

function run(file, ...args) {
    execFileSync(process.execPath, [path.join(__dirname, file), ...args], { stdio: 'inherit' });
}

run('build-asar.cjs', installDir, buildDir);
run('build-patch.cjs', installDir, buildDir);
run('verify-shell.cjs', originalArchive, path.join(buildDir, 'zh.asar'));

const template = fs.readFileSync(path.join(__dirname, 'patch.ps1.in'), 'utf8');
const payload = fs.readFileSync(path.join(buildDir, 'payload.gz')).toString('base64');
const script = template.replace('__PAYLOAD__', payload).replace(/\r?\n/g, '\r\n');
const output = path.join(distDir, 'LearnHarness-0.9.3-Windows-zh-CN.ps1');
fs.writeFileSync(output, '\uFEFF' + script, 'utf8');
console.log(output);

// CMD stops before the embedded PowerShell payload, which exceeds its line limit.
const launcher = fs.readFileSync(path.join(__dirname, 'launcher.bat.in'), 'utf8').trimEnd().replace(/\r?\n/g, '\r\n');
const batch = output.replace(/\.ps1$/, '.bat');
fs.writeFileSync(batch, launcher + '\r\n' + script, 'utf8');
console.log(batch);
