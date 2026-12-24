package main

import (
	"encoding/json"
	"errors"
)

func validateCrossCut(raw []byte) error {
	var p struct {
		Settings struct {
			Format int `json:"crosscutFormat"`
		} `json:"settings"`
	}
	if json.Unmarshal(raw, &p) != nil || p.Settings.Format != 1 {
		return errors.New("Этот файл не является проектом CrossCut Analyzer поддерживаемой версии.")
	}
	return nil
}
