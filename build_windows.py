"""Build the current source snapshot in isolation; never regenerate files in checkout."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent
EXE = "CrossCut Analyzer.exe"


def settings_path():
    return Path(os.environ.get("LOCALAPPDATA", Path.home())) / "CrossCut Analyzer" / "build-folder.txt"


def choose_output():
    from tkinter import Tk, filedialog
    root = Tk()
    root.withdraw()
    try:
        try:
            folder = Path(settings_path().read_text(encoding="utf-8").strip())
        except OSError:
            folder = Path.home() / "Documents"
        if not folder.is_dir():
            folder = Path.home()
        choice = filedialog.asksaveasfilename(
            parent=root, title="Save CrossCut Analyzer executable",
            initialdir=str(folder), initialfile=EXE, defaultextension=".exe",
            filetypes=[("Windows executable", "*.exe")], confirmoverwrite=True)
        return Path(choice) if choice else None
    finally:
        root.destroy()


def stage(source, target):
    # Include current (even uncommitted) source and resources, not Git history,
    # engineering files, local builds or old generated bundles.
    for pattern in ("*.go", "go.mod", "go.sum", "*.syso", "build_runtime.py", "BUILD_SOURCES.txt"):
        for path in source.glob(pattern):
            shutil.copy2(path, target / path.name)
    shutil.copytree(source / "web", target / "web", ignore=shutil.ignore_patterns(
        "runtime.crosscut.js", "runtime.crosscut.css"))
    subprocess.run([sys.executable, "build_runtime.py"], cwd=target, check=True)


def build(output, source=ROOT):
    output = output.expanduser().resolve()
    if output.suffix.lower() != ".exe":
        raise ValueError("Output must have the .exe extension.")
    if output.is_relative_to(source.resolve()):
        raise ValueError("Choose an output outside the project directory to keep the checkout clean.")
    if not output.parent.is_dir():
        raise ValueError("Output directory does not exist.")
    env = dict(os.environ)
    env.pop("GOOS", None)
    env.pop("GOARCH", None)
    with tempfile.TemporaryDirectory(prefix="crosscut-build-") as directory:
        work = Path(directory)
        stage(source, work)
        subprocess.run(["go", "version"], cwd=work, env=env, check=True)
        subprocess.run(["go", "test", "./..."], cwd=work, env=env, check=True)
        env.update(GOOS="windows", GOARCH="amd64", CGO_ENABLED="0")
        artifact = work / EXE
        subprocess.run(["go", "build", "-trimpath", "-ldflags=-H windowsgui", "-o", str(artifact), "."],
                       cwd=work, env=env, check=True)
        # Replace only after a successful build, including across filesystem boundaries.
        fd, name = tempfile.mkstemp(prefix=".crosscut-", suffix=".tmp", dir=output.parent)
        os.close(fd)
        try:
            shutil.copy2(artifact, name)
            os.replace(name, output)
        finally:
            Path(name).unlink(missing_ok=True)
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="EXE output path; skip the Save As dialog")
    args = parser.parse_args()
    output = args.output or choose_output()
    if output is None:
        print("Build cancelled.")
        return
    output = build(output)
    if args.output is None:
        try:
            path = settings_path()
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(str(output.parent), encoding="utf-8")
        except OSError as error:
            print("Could not remember output folder:", error, file=sys.stderr)
    print("Built:", output)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        print("Build failed:", error, file=sys.stderr)
        sys.exit(1)
