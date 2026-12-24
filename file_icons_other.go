//go:build !windows

package main

// File associations are a Windows-only feature.
func registerFileIcons() {}
