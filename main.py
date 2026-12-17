# /// script
# dependencies = [
#     "pygame-ce",
#     "numpy",
# ]
# ///
import asyncio
import sys

import numpy  # noqa: F401
import pygame  # noqa: F401

import flower


async def main() -> None:
    """Run the interactive flower bouquet animation in the browser."""
    await flower.run_web()


if __name__ == "__main__":
    if sys.platform == "emscripten":
        asyncio.run(main())
    else:
        flower.main()
