"""Вычисление арифметических выражений без eval.

Поддерживает: +, -, *, /, скобки, унарный минус (и плюс), дробные числа.
Функция calc(строка) возвращает число (float).
На деление на ноль и некорректный ввод бросает ValueError.
"""


class _Parser:
    def __init__(self, text):
        if not isinstance(text, str):
            raise ValueError("Выражение должно быть строкой")
        self.text = text
        self.pos = 0
        self.n = len(text)

    def _skip_spaces(self):
        while self.pos < self.n and self.text[self.pos].isspace():
            self.pos += 1

    def parse(self):
        self._skip_spaces()
        if self.pos >= self.n:
            raise ValueError("Пустое выражение")
        value = self._parse_expr()
        self._skip_spaces()
        if self.pos != self.n:
            raise ValueError(
                "Неожиданный символ на позиции %d: %r" % (self.pos, self.text[self.pos])
            )
        return value

    def _parse_expr(self):
        value = self._parse_term()
        while True:
            self._skip_spaces()
            if self.pos < self.n and self.text[self.pos] in "+-":
                op = self.text[self.pos]
                self.pos += 1
                rhs = self._parse_term()
                if op == "+":
                    value += rhs
                else:
                    value -= rhs
            else:
                return value

    def _parse_term(self):
        value = self._parse_unary()
        while True:
            self._skip_spaces()
            if self.pos < self.n and self.text[self.pos] in "*/":
                op = self.text[self.pos]
                self.pos += 1
                rhs = self._parse_unary()
                if op == "*":
                    value *= rhs
                else:
                    if rhs == 0:
                        raise ValueError("Деление на ноль")
                    value /= rhs
            else:
                return value

    def _parse_unary(self):
        self._skip_spaces()
        if self.pos < self.n and self.text[self.pos] in "+-":
            op = self.text[self.pos]
            self.pos += 1
            operand = self._parse_unary()
            return -operand if op == "-" else operand
        return self._parse_primary()

    def _parse_primary(self):
        self._skip_spaces()
        if self.pos >= self.n:
            raise ValueError("Неожиданный конец выражения")

        ch = self.text[self.pos]
        if ch == "(":
            self.pos += 1
            value = self._parse_expr()
            self._skip_spaces()
            if self.pos >= self.n or self.text[self.pos] != ")":
                raise ValueError("Не закрыта скобка")
            self.pos += 1
            return value

        if ch == ")":
            raise ValueError("Лишняя закрывающая скобка")

        if ch.isdigit() or ch == ".":
            return self._parse_number()

        raise ValueError("Некорректный символ на позиции %d: %r" % (self.pos, ch))

    def _parse_number(self):
        self._skip_spaces()
        start = self.pos
        dots = 0
        digits = 0
        while self.pos < self.n:
            ch = self.text[self.pos]
            if ch.isdigit():
                digits += 1
                self.pos += 1
            elif ch == ".":
                dots += 1
                if dots > 1:
                    raise ValueError("Некорректное число на позиции %d" % start)
                self.pos += 1
            else:
                break
        if digits == 0:
            raise ValueError("Некорректное число на позиции %d" % start)
        token = self.text[start:self.pos]
        try:
            return float(token)
        except ValueError:
            raise ValueError("Некорректное число на позиции %d" % start)


def calc(expression):
    """Вычислить арифметическое выражение и вернуть результат."""
    return _Parser(expression).parse()
