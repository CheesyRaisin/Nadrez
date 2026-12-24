package main

import (
	"errors"
	"fmt"
	"os"

	"syscall"
	"unsafe"
)

const classesPath = `Software\Classes\`

// Use Windows native registry functions, retaining the original v119(2) policy.
var (
	advapi122    = syscall.NewLazyDLL("advapi32.dll")
	regCreate122 = advapi122.NewProc("RegCreateKeyExW")
	regSet122    = advapi122.NewProc("RegSetValueExW")
)

func iconRegRead(root syscall.Handle, path, name string) (string, error) {
	p, e := syscall.UTF16PtrFromString(path)
	if e != nil {
		return "", e
	}
	n, e := syscall.UTF16PtrFromString(name)
	if e != nil {
		return "", e
	}
	var k syscall.Handle
	e = syscall.RegOpenKeyEx(root, p, 0, syscall.KEY_QUERY_VALUE, &k)
	if errors.Is(e, syscall.ERROR_FILE_NOT_FOUND) {
		return "", nil
	}
	if e != nil {
		return "", e
	}
	defer syscall.RegCloseKey(k)
	var t, size uint32
	e = syscall.RegQueryValueEx(k, n, nil, &t, nil, &size)
	if errors.Is(e, syscall.ERROR_FILE_NOT_FOUND) {
		return "", nil
	}
	if e != nil {
		return "", e
	}
	if t != syscall.REG_SZ && t != syscall.REG_EXPAND_SZ {
		return "", fmt.Errorf("unexpected registry type %d", t)
	}
	if size == 0 {
		return "", nil
	}
	if size > 1<<20 {
		return "", fmt.Errorf("registry value too large")
	}
	buf := make([]uint16, (size+1)/2)
	e = syscall.RegQueryValueEx(k, n, nil, &t, (*byte)(unsafe.Pointer(&buf[0])), &size)
	if e != nil {
		return "", e
	}
	return syscall.UTF16ToString(buf), nil
}
func iconRegWrite(path, name, value string) (bool, error) {
	old, e := iconRegRead(syscall.HKEY_CURRENT_USER, path, name)
	if e != nil || old == value {
		return false, e
	}
	p, e := syscall.UTF16PtrFromString(path)
	if e != nil {
		return false, e
	}
	n, e := syscall.UTF16PtrFromString(name)
	if e != nil {
		return false, e
	}
	v, e := syscall.UTF16FromString(value)
	if e != nil {
		return false, e
	}
	var k syscall.Handle
	var disp uint32
	r, _, _ := regCreate122.Call(uintptr(syscall.HKEY_CURRENT_USER), uintptr(unsafe.Pointer(p)), 0, 0, 0, uintptr(syscall.KEY_SET_VALUE), 0, uintptr(unsafe.Pointer(&k)), uintptr(unsafe.Pointer(&disp)))
	if r != 0 {
		return false, syscall.Errno(r)
	}
	defer syscall.RegCloseKey(k)
	r, _, _ = regSet122.Call(uintptr(k), uintptr(unsafe.Pointer(n)), 0, uintptr(syscall.REG_SZ), uintptr(unsafe.Pointer(&v[0])), uintptr(len(v)*2))
	if r != 0 {
		return false, syscall.Errno(r)
	}
	return true, nil
}

func registerFileIcons() {
	exe, err := os.Executable()
	if err != nil {
		return
	}
	types := []struct {
		ext, progID, title string
		resource           int
	}{
		{".ccproj", "Programmki.CrossCut.Analysis", "Проект анализа CrossCut", 2},
		{".ccbank", "Programmki.CrossCut.Research", "Проект исследования CrossCut", 3},
	}
	// Never change UserChoice or replace another registered file type.
	eligible := types[:0:0]
	for _, t := range types {
		current, e := iconRegRead(syscall.HKEY_CLASSES_ROOT, t.ext, "")
		if e != nil || (current != "" && current != t.progID) {
			continue
		}
		choice, e := iconRegRead(syscall.HKEY_CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\`+t.ext+`\UserChoice`, "ProgId")
		if e != nil || (choice != "" && choice != t.progID) {
			continue
		}
		eligible = append(eligible, t)
	}
	if len(eligible) == 0 {
		return
	}

	changed := false
	defer func() {
		if changed {
			// SHCNE_ASSOCCHANGED, SHCNF_IDLIST.
			syscall.NewLazyDLL("shell32.dll").NewProc("SHChangeNotify").Call(0x08000000, 0, 0, 0)
		}
	}()
	for _, t := range eligible {
		// Recheck before writing the association.
		current, e := iconRegRead(syscall.HKEY_CLASSES_ROOT, t.ext, "")
		if e != nil || (current != "" && current != t.progID) {
			continue
		}
		choice, e := iconRegRead(syscall.HKEY_CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\`+t.ext+`\UserChoice`, "ProgId")
		if e != nil || (choice != "" && choice != t.progID) {
			continue
		}
		// Register our icon before connecting the extension to it.
		entries := []struct{ path, value string }{
			{classesPath + t.progID, t.title},
			{classesPath + t.progID + `\DefaultIcon`, fmt.Sprintf(`"%s",-%d`, exe, t.resource)},
			{classesPath + t.ext, t.progID},
		}
		for _, entry := range entries {
			c, err := iconRegWrite(entry.path, "", entry.value)
			changed = changed || c
			if err != nil {
				break
			}
		}
	}
}
