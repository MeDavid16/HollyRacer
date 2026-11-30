// Holly Wu Race Game - single-file Windows installer.
// HollyWuRaceGame-Setup.exe = this small program + the game zip appended to it (see Tools/Package.bat).
// It installs for the current user (no admin rights needed) into %LOCALAPPDATA%\Programs\Holly Wu Race Game,
// adds Desktop and Start menu shortcuts and an entry in Settings > Apps so it can be uninstalled normally.
//
//   HollyWuRaceGame-Setup.exe                      normal install with dialogs
//   HollyWuRaceGame-Setup.exe /S /D=C:\Games\HWRG  silent install to a folder (used by the packaging self-test)
//   Uninstall.exe /uninstall                       remove the game (what Settings > Apps runs)
//
// Build (Linux or Windows): zig cc -target x86_64-windows-gnu -O2 -municode -Wl,--subsystem,windows setup.c miniz.c setup.rc
//   -lole32 -luuid -lshell32 -lcomctl32 -ladvapi32 -o setup-stub.exe
#define WIN32_LEAN_AND_MEAN
#define _WIN32_WINNT 0x0A00
#define WINVER 0x0A00
#define NTDDI_VERSION 0x0A000006
#define UNICODE
#define _UNICODE
#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <shobjidl.h>
#include <objbase.h>
#include <commctrl.h>
#include <wchar.h>
#include <stdio.h>
#include "miniz.h"

#define APP_NAME L"Holly Wu Race Game"
#define APP_EXE L"HollyRacer.exe"
#define APP_VERSION L"1.1.0"
#define UNINSTALL_KEY L"Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\HollyWuRaceGame"

static HANDLE gSelf = INVALID_HANDLE_VALUE;
static unsigned long long gOverlay = 0, gArchiveSize = 0;
static wchar_t gDir[MAX_PATH * 2];
static wchar_t gSelfPath[MAX_PATH * 2];
static int gSilent = 0, gNoShortcuts = 0;
static HWND gWnd = NULL, gBar = NULL, gLabel = NULL;
static volatile LONG gDone = 0, gProgress = 0;
static wchar_t gError[512];

// ---------------------------------------------------------------- reading the appended zip
static unsigned long long OverlayOffset(HANDLE h)
{
	IMAGE_DOS_HEADER dos; DWORD rd; LARGE_INTEGER p;
	p.QuadPart = 0; SetFilePointerEx(h, p, NULL, FILE_BEGIN);
	if (!ReadFile(h, &dos, sizeof(dos), &rd, NULL) || rd != sizeof(dos) || dos.e_magic != IMAGE_DOS_SIGNATURE) return 0;
	IMAGE_NT_HEADERS64 nt; p.QuadPart = dos.e_lfanew; SetFilePointerEx(h, p, NULL, FILE_BEGIN);
	if (!ReadFile(h, &nt, sizeof(nt), &rd, NULL) || nt.Signature != IMAGE_NT_SIGNATURE) return 0;
	const unsigned long long secOfs = dos.e_lfanew + 4 + sizeof(IMAGE_FILE_HEADER) + nt.FileHeader.SizeOfOptionalHeader;
	unsigned long long end = 0;
	for (int i = 0; i < nt.FileHeader.NumberOfSections; ++i)
	{
		IMAGE_SECTION_HEADER s; p.QuadPart = secOfs + i * sizeof(s); SetFilePointerEx(h, p, NULL, FILE_BEGIN);
		if (!ReadFile(h, &s, sizeof(s), &rd, NULL)) return 0;
		const unsigned long long e = (unsigned long long)s.PointerToRawData + s.SizeOfRawData;
		if (e > end) end = e;
	}
	return end;
}

static size_t ZipRead(void* opaque, mz_uint64 ofs, void* buf, size_t n)
{
	(void)opaque; LARGE_INTEGER p; p.QuadPart = (LONGLONG)(gOverlay + ofs);
	if (!SetFilePointerEx(gSelf, p, NULL, FILE_BEGIN)) return 0;
	size_t total = 0;
	while (total < n)
	{
		DWORD chunk = (DWORD)((n - total) > (1u << 30) ? (1u << 30) : (n - total)), rd = 0;
		if (!ReadFile(gSelf, (char*)buf + total, chunk, &rd, NULL) || rd == 0) break;
		total += rd;
	}
	return total;
}

static size_t FileWrite(void* opaque, mz_uint64 ofs, const void* buf, size_t n)
{
	HANDLE h = (HANDLE)opaque; LARGE_INTEGER p; p.QuadPart = (LONGLONG)ofs; DWORD wr = 0;
	SetFilePointerEx(h, p, NULL, FILE_BEGIN);
	return WriteFile(h, buf, (DWORD)n, &wr, NULL) ? wr : 0;
}

// ---------------------------------------------------------------- helpers
static void Join(wchar_t* out, size_t cap, const wchar_t* a, const wchar_t* b) { swprintf(out, cap, L"%ls\\%ls", a, b); }

static int MakeDirs(const wchar_t* dir) { int r = SHCreateDirectoryExW(NULL, dir, NULL); return r == ERROR_SUCCESS || r == ERROR_ALREADY_EXISTS || r == ERROR_FILE_EXISTS; }

static void MakeShortcut(const wchar_t* lnk, const wchar_t* target, const wchar_t* workdir)
{
	IShellLinkW* sl = NULL;
	if (FAILED(CoCreateInstance(&CLSID_ShellLink, NULL, CLSCTX_INPROC_SERVER, &IID_IShellLinkW, (void**)&sl))) return;
	sl->lpVtbl->SetPath(sl, target); sl->lpVtbl->SetWorkingDirectory(sl, workdir);
	sl->lpVtbl->SetDescription(sl, APP_NAME); sl->lpVtbl->SetIconLocation(sl, target, 0);
	IPersistFile* pf = NULL;
	if (SUCCEEDED(sl->lpVtbl->QueryInterface(sl, &IID_IPersistFile, (void**)&pf))) { pf->lpVtbl->Save(pf, lnk, TRUE); pf->lpVtbl->Release(pf); }
	sl->lpVtbl->Release(sl);
}

static void ShortcutPath(REFKNOWNFOLDERID folder, wchar_t* out, size_t cap)
{
	PWSTR base = NULL; out[0] = 0;
	if (SUCCEEDED(SHGetKnownFolderPath(folder, 0, NULL, &base))) { swprintf(out, cap, L"%ls\\%ls.lnk", base, APP_NAME); CoTaskMemFree(base); }
}

static void SetStr(HKEY k, const wchar_t* name, const wchar_t* v) { RegSetValueExW(k, name, 0, REG_SZ, (const BYTE*)v, (DWORD)((wcslen(v) + 1) * sizeof(wchar_t))); }

// ---------------------------------------------------------------- install
static DWORD WINAPI InstallThread(LPVOID unused)
{
	(void)unused;
	mz_zip_archive zip; memset(&zip, 0, sizeof(zip));
	zip.m_pRead = ZipRead;
	if (!mz_zip_reader_init(&zip, gArchiveSize, 0)) { wcscpy(gError, L"The installer file is damaged. Please download it again."); InterlockedExchange(&gDone, 2); return 0; }
	const mz_uint count = mz_zip_reader_get_num_files(&zip);
	unsigned long long total = 0, done = 0;
	for (mz_uint i = 0; i < count; ++i) { mz_zip_archive_file_stat st; if (mz_zip_reader_file_stat(&zip, i, &st)) total += st.m_uncomp_size; }

	ULARGE_INTEGER freeBytes; MakeDirs(gDir);
	if (GetDiskFreeSpaceExW(gDir, &freeBytes, NULL, NULL) && freeBytes.QuadPart < total + (64ull << 20))
	{
		swprintf(gError, 512, L"Not enough free disk space. The game needs %.1f GB.", total / 1073741824.0);
		mz_zip_reader_end(&zip); InterlockedExchange(&gDone, 2); return 0;
	}
	for (mz_uint i = 0; i < count; ++i)
	{
		mz_zip_archive_file_stat st;
		if (!mz_zip_reader_file_stat(&zip, i, &st)) continue;
		// strip the top folder ("Holly Wu Race Game/") from the path inside the zip
		const char* rel = st.m_filename; const char* slash = strchr(rel, '/');
		if (slash) rel = slash + 1;
		if (!*rel) continue;
		wchar_t wrel[MAX_PATH * 2]; MultiByteToWideChar(CP_UTF8, 0, rel, -1, wrel, MAX_PATH * 2);
		for (wchar_t* c = wrel; *c; ++c) if (*c == L'/') *c = L'\\';
		wchar_t out[MAX_PATH * 3]; Join(out, MAX_PATH * 3, gDir, wrel);
		if (mz_zip_reader_is_file_a_directory(&zip, i)) { MakeDirs(out); continue; }
		wchar_t parent[MAX_PATH * 3]; wcscpy(parent, out); wchar_t* last = wcsrchr(parent, L'\\'); if (last) { *last = 0; MakeDirs(parent); }
		HANDLE h = CreateFileW(out, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
		if (h == INVALID_HANDLE_VALUE)
		{
			swprintf(gError, 512, L"Could not write %ls.\n\nIf the game is running, close it and run the installer again.", wrel);
			mz_zip_reader_end(&zip); InterlockedExchange(&gDone, 2); return 0;
		}
		const mz_bool ok = mz_zip_reader_extract_to_callback(&zip, i, FileWrite, h, 0);
		CloseHandle(h);
		if (!ok) { swprintf(gError, 512, L"Could not unpack %ls. The installer file may be damaged.", wrel); mz_zip_reader_end(&zip); InterlockedExchange(&gDone, 2); return 0; }
		done += st.m_uncomp_size;
		InterlockedExchange(&gProgress, total ? (LONG)(done * 1000 / total) : 1000);
	}
	mz_zip_reader_end(&zip);

	// uninstaller = this program without the game attached
	wchar_t un[MAX_PATH * 3]; Join(un, MAX_PATH * 3, gDir, L"Uninstall.exe");
	HANDLE uh = CreateFileW(un, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
	if (uh != INVALID_HANDLE_VALUE)
	{
		char* buf = (char*)malloc((size_t)gOverlay);
		if (buf) { LARGE_INTEGER p; DWORD rd = 0, wr = 0; p.QuadPart = 0; SetFilePointerEx(gSelf, p, NULL, FILE_BEGIN); if (ReadFile(gSelf, buf, (DWORD)gOverlay, &rd, NULL)) WriteFile(uh, buf, rd, &wr, NULL); }
		free(buf); CloseHandle(uh);
	}

	CoInitializeEx(NULL, COINIT_APARTMENTTHREADED);
	wchar_t exe[MAX_PATH * 3]; Join(exe, MAX_PATH * 3, gDir, APP_EXE);
	if (!gNoShortcuts)
	{
		wchar_t lnk[MAX_PATH * 3];
		ShortcutPath(&FOLDERID_Desktop, lnk, MAX_PATH * 3); if (lnk[0]) MakeShortcut(lnk, exe, gDir);
		ShortcutPath(&FOLDERID_Programs, lnk, MAX_PATH * 3); if (lnk[0]) MakeShortcut(lnk, exe, gDir);
		HKEY k;
		if (RegCreateKeyExW(HKEY_CURRENT_USER, UNINSTALL_KEY, 0, NULL, 0, KEY_WRITE, NULL, &k, NULL) == ERROR_SUCCESS)
		{
			wchar_t cmd[MAX_PATH * 3]; swprintf(cmd, MAX_PATH * 3, L"\"%ls\" /uninstall", un);
			SetStr(k, L"DisplayName", APP_NAME); SetStr(k, L"DisplayVersion", APP_VERSION); SetStr(k, L"Publisher", L"David Wu");
			SetStr(k, L"DisplayIcon", exe); SetStr(k, L"InstallLocation", gDir); SetStr(k, L"UninstallString", cmd);
			DWORD one = 1, kb = (DWORD)(total / 1024);
			RegSetValueExW(k, L"NoModify", 0, REG_DWORD, (const BYTE*)&one, 4); RegSetValueExW(k, L"NoRepair", 0, REG_DWORD, (const BYTE*)&one, 4);
			RegSetValueExW(k, L"EstimatedSize", 0, REG_DWORD, (const BYTE*)&kb, 4);
			RegCloseKey(k);
		}
	}
	CoUninitialize();
	InterlockedExchange(&gProgress, 1000);
	InterlockedExchange(&gDone, 1);
	return 0;
}

// ---------------------------------------------------------------- progress window
static LRESULT CALLBACK WndProc(HWND h, UINT m, WPARAM w, LPARAM l)
{
	switch (m)
	{
	case WM_TIMER:
		SendMessageW(gBar, PBM_SETPOS, (WPARAM)gProgress, 0);
		{ wchar_t t[128]; swprintf(t, 128, L"Installing Holly Wu Race Game...  %d%%", (int)(gProgress / 10)); SetWindowTextW(gLabel, t); }
		if (gDone) { KillTimer(h, 1); DestroyWindow(h); }
		return 0;
	case WM_CTLCOLORSTATIC: SetBkMode((HDC)w, TRANSPARENT); return (LRESULT)GetSysColorBrush(COLOR_WINDOW);
	case WM_CLOSE: return 0; // can't cancel half-way
	case WM_DESTROY: PostQuitMessage(0); return 0;
	}
	return DefWindowProcW(h, m, w, l);
}

static void RunWithProgress(HINSTANCE inst)
{
	INITCOMMONCONTROLSEX icc = { sizeof(icc), ICC_PROGRESS_CLASS }; InitCommonControlsEx(&icc);
	WNDCLASSW wc = { 0 }; wc.lpfnWndProc = WndProc; wc.hInstance = inst; wc.lpszClassName = L"HWRGSetup";
	wc.hbrBackground = GetSysColorBrush(COLOR_WINDOW); wc.hCursor = LoadCursor(NULL, IDC_ARROW); wc.hIcon = LoadIconW(inst, MAKEINTRESOURCEW(1));
	RegisterClassW(&wc);
	const UINT dpi = GetDpiForSystem(); const int S = (int)dpi;
	const int ww = MulDiv(520, S, 96), wh = MulDiv(170, S, 96);
	gWnd = CreateWindowExW(0, wc.lpszClassName, L"Holly Wu Race Game Setup", WS_CAPTION | WS_SYSMENU,
		(GetSystemMetrics(SM_CXSCREEN) - ww) / 2, (GetSystemMetrics(SM_CYSCREEN) - wh) / 2, ww, wh, NULL, NULL, inst, NULL);
	NONCLIENTMETRICSW ncm = { sizeof(ncm) }; SystemParametersInfoW(SPI_GETNONCLIENTMETRICS, sizeof(ncm), &ncm, 0);
	ncm.lfMessageFont.lfHeight = -MulDiv(11, S, 72); HFONT font = CreateFontIndirectW(&ncm.lfMessageFont);
	gLabel = CreateWindowW(L"STATIC", L"Installing Holly Wu Race Game...", WS_CHILD | WS_VISIBLE, MulDiv(24, S, 96), MulDiv(20, S, 96), MulDiv(460, S, 96), MulDiv(26, S, 96), gWnd, NULL, inst, NULL);
	gBar = CreateWindowW(PROGRESS_CLASSW, NULL, WS_CHILD | WS_VISIBLE | PBS_SMOOTH, MulDiv(24, S, 96), MulDiv(60, S, 96), MulDiv(460, S, 96), MulDiv(24, S, 96), gWnd, NULL, inst, NULL);
	SendMessageW(gLabel, WM_SETFONT, (WPARAM)font, TRUE);
	SendMessageW(gBar, PBM_SETRANGE32, 0, 1000);
	ShowWindow(gWnd, SW_SHOW); UpdateWindow(gWnd);
	SetTimer(gWnd, 1, 100, NULL);
	CloseHandle(CreateThread(NULL, 0, InstallThread, NULL, 0, NULL));
	MSG msg; while (GetMessageW(&msg, NULL, 0, 0) > 0) { TranslateMessage(&msg); DispatchMessageW(&msg); }
	DeleteObject(font);
}

// ---------------------------------------------------------------- uninstall
static int Uninstall(void)
{
	wchar_t dir[MAX_PATH * 2]; wcscpy(dir, gSelfPath); wchar_t* last = wcsrchr(dir, L'\\'); if (last) *last = 0;
	wchar_t exe[MAX_PATH * 3]; Join(exe, MAX_PATH * 3, dir, APP_EXE);
	if (GetFileAttributesW(exe) == INVALID_FILE_ATTRIBUTES) { MessageBoxW(NULL, L"Holly Wu Race Game was not found next to this uninstaller.", APP_NAME, MB_ICONWARNING); return 1; }
	if (!gSilent && MessageBoxW(NULL, L"Remove Holly Wu Race Game from this computer?\n\nYour saved options and best times are kept.", L"Uninstall Holly Wu Race Game", MB_YESNO | MB_ICONQUESTION) != IDYES) return 0;
	wchar_t lnk[MAX_PATH * 3];
	ShortcutPath(&FOLDERID_Desktop, lnk, MAX_PATH * 3); if (lnk[0]) DeleteFileW(lnk);
	ShortcutPath(&FOLDERID_Programs, lnk, MAX_PATH * 3); if (lnk[0]) DeleteFileW(lnk);
	RegDeleteTreeW(HKEY_CURRENT_USER, UNINSTALL_KEY);
	// the folder (including this running Uninstall.exe) is removed by a hidden helper a moment after we exit
	wchar_t cmd[MAX_PATH * 4]; swprintf(cmd, MAX_PATH * 4, L"cmd.exe /c ping 127.0.0.1 -n 3 > nul & rmdir /s /q \"%ls\"", dir);
	STARTUPINFOW si = { sizeof(si) }; si.dwFlags = STARTF_USESHOWWINDOW; si.wShowWindow = SW_HIDE; PROCESS_INFORMATION pi;
	wchar_t tmp[MAX_PATH]; GetTempPathW(MAX_PATH, tmp);
	if (CreateProcessW(NULL, cmd, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, tmp, &si, &pi)) { CloseHandle(pi.hThread); CloseHandle(pi.hProcess); }
	if (!gSilent) MessageBoxW(NULL, L"Holly Wu Race Game has been removed. Thanks for playing!", APP_NAME, MB_ICONINFORMATION);
	return 0;
}

// ---------------------------------------------------------------- entry
int WINAPI wWinMain(HINSTANCE inst, HINSTANCE prev, PWSTR cmdline, int show)
{
	(void)prev; (void)show;
	GetModuleFileNameW(NULL, gSelfPath, MAX_PATH * 2);
	int argc = 0; LPWSTR* argv = CommandLineToArgvW(GetCommandLineW(), &argc);
	int uninstall = 0; gDir[0] = 0;
	for (int i = 1; i < argc; ++i)
	{
		if (!_wcsicmp(argv[i], L"/uninstall")) uninstall = 1;
		else if (!_wcsicmp(argv[i], L"/S")) gSilent = 1;
		else if (!_wcsicmp(argv[i], L"/NOSHORTCUTS")) gNoShortcuts = 1;
		else if (!_wcsnicmp(argv[i], L"/D=", 3)) wcsncpy(gDir, argv[i] + 3, MAX_PATH * 2 - 1);
	}
	(void)cmdline;
	if (uninstall) return Uninstall();

	gSelf = CreateFileW(gSelfPath, GENERIC_READ, FILE_SHARE_READ, NULL, OPEN_EXISTING, 0, NULL);
	LARGE_INTEGER size; GetFileSizeEx(gSelf, &size);
	gOverlay = OverlayOffset(gSelf);
	if (!gOverlay || (unsigned long long)size.QuadPart <= gOverlay + 22)
	{
		if (!gSilent) MessageBoxW(NULL, L"This installer has no game inside it. Please download HollyWuRaceGame-Setup.exe again.", APP_NAME, MB_ICONERROR);
		return 2;
	}
	gArchiveSize = (unsigned long long)size.QuadPart - gOverlay;
	if (!gDir[0])
	{
		PWSTR base = NULL;
		if (SUCCEEDED(SHGetKnownFolderPath(&FOLDERID_UserProgramFiles, KF_FLAG_CREATE, NULL, &base))) { Join(gDir, MAX_PATH * 2, base, APP_NAME); CoTaskMemFree(base); }
		else { wchar_t la[MAX_PATH]; GetEnvironmentVariableW(L"LOCALAPPDATA", la, MAX_PATH); swprintf(gDir, MAX_PATH * 2, L"%ls\\Programs\\%ls", la, APP_NAME); }
	}
	if (gSilent) { InstallThread(NULL); return gDone == 1 ? 0 : 3; }

	wchar_t msg[1024];
	swprintf(msg, 1024, L"Welcome! This will install Holly Wu Race Game on your computer.\n\nFolder:\n%ls\n\nIt needs about 1.5 GB of space and adds a shortcut to your Desktop and Start menu. No administrator rights needed.\n\nInstall now?", gDir);
	if (MessageBoxW(NULL, msg, L"Holly Wu Race Game Setup", MB_YESNO | MB_ICONINFORMATION) != IDYES) return 0;
	RunWithProgress(inst);
	if (gDone != 1) { MessageBoxW(NULL, gError[0] ? gError : L"Installation did not finish.", L"Holly Wu Race Game Setup", MB_ICONERROR); return 3; }
	if (MessageBoxW(NULL, L"Holly Wu Race Game is installed!\n\nYou can start it any time from the shortcut on your Desktop or the Start menu.\n\nPlay now?", L"Holly Wu Race Game Setup", MB_YESNO | MB_ICONINFORMATION) == IDYES)
	{
		wchar_t exe[MAX_PATH * 3]; Join(exe, MAX_PATH * 3, gDir, APP_EXE);
		ShellExecuteW(NULL, L"open", exe, NULL, gDir, SW_SHOWNORMAL);
	}
	return 0;
}
