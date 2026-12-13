# Every target runs in the project environment that `uv sync` creates in .venv
install:
	uv sync --locked

run:
	uv run python -m autojudge

lint:
	uv run isort autojudge --check-only
	uv run flake8 autojudge
	uv run black autojudge --check
	uv run pyright

format:
	uv run isort autojudge
	uv run black autojudge
	uv run flake8 autojudge
	uv run pyright

.PHONY: test
test:
	uv run python -m pytest
