"""Числа Фибоначчи, не превышающие 100."""


def fibonacci_up_to(limit: int) -> list[int]:
    """Вернуть числа Фибоначчи от 0 до limit включительно."""
    numbers: list[int] = []
    a, b = 0, 1
    while a <= limit:
        numbers.append(a)
        a, b = b, a + b
    return numbers


def main() -> None:
    numbers = fibonacci_up_to(100)
    print("Числа Фибоначчи до 100:")
    print(", ".join(map(str, numbers)))


if __name__ == "__main__":
    main()
