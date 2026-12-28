"""Regression: staging uses current sources; no checkout mutation, failed build preserves EXE."""
import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import build_windows as b


class BuildIsolation(unittest.TestCase):
    def test_isolation(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source = root / "source"
            source.mkdir()
            (source / "web").mkdir()
            (source / "BUILD_SOURCES.txt").write_text("JS (in concatenation order):\na.js\nCSS (in concatenation order):\na.css\n")
            (source / "web/a.js").write_text("dirty source")
            (source / "web/a.css").write_text("dirty css")
            (source / "web/runtime.crosscut.js").write_text("old committed bundle")
            (source / "web/runtime.crosscut.css").write_text("old committed css")
            (source / "build_runtime.py").write_bytes((b.ROOT / "build_runtime.py").read_bytes())
            (source / "go.mod").write_text("module test")
            output = root / "test.exe"
            output.write_bytes(b"old exe")
            def snapshot():
                return {p.relative_to(source): hashlib.sha256(p.read_bytes()).digest()
                        for p in source.rglob("*") if p.is_file()}
            original = snapshot()
            run = subprocess.run
            fail = False
            def mock_run(args, **kw):
                if args[0] != "go":
                    return run(args, **kw)
                work = kw["cwd"]
                self.assertNotEqual(work, source)
                self.assertEqual((work / "web/runtime.crosscut.js").read_text().strip(), "dirty source")
                if args[1] == "build":
                    if fail:
                        raise subprocess.CalledProcessError(1, args)
                    Path(args[args.index("-o") + 1]).write_bytes(b"new exe")
            with patch.object(b.subprocess, "run", side_effect=mock_run):
                b.build(output, source)
                self.assertEqual(output.read_bytes(), b"new exe")
                self.assertEqual(snapshot(), original)
                fail = True
                with self.assertRaises(subprocess.CalledProcessError):
                    b.build(output, source)
                self.assertEqual(output.read_bytes(), b"new exe")
                self.assertEqual(snapshot(), original)
                with self.assertRaises(ValueError):
                    b.build(source / "bad.exe", source)


if __name__ == "__main__":
    unittest.main()
