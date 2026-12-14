import unittest

from calc import calc


class TestCalc(unittest.TestCase):
    def test_addition(self):
        self.assertEqual(calc("2 + 3"), 5)

    def test_subtraction(self):
        self.assertEqual(calc("10 - 4"), 6)

    def test_multiplication(self):
        self.assertEqual(calc("6 * 7"), 42)

    def test_division(self):
        self.assertEqual(calc("10 / 4"), 2.5)

    def test_operator_precedence(self):
        self.assertEqual(calc("2 + 3 * 4"), 14)

    def test_parentheses(self):
        self.assertEqual(calc("(2 + 3) * 4"), 20)

    def test_nested_parentheses(self):
        self.assertEqual(calc("((1 + 2) * (3 + 4)) / 7"), 3)

    def test_unary_minus(self):
        self.assertEqual(calc("-5 + 2"), -3)

    def test_unary_minus_before_parentheses(self):
        self.assertEqual(calc("-(2 + 3) * 2"), -10)

    def test_unary_plus(self):
        self.assertEqual(calc("+4 * -2"), -8)

    def test_floats(self):
        self.assertAlmostEqual(calc("1.5 * 2.5"), 3.75)

    def test_float_starting_with_dot(self):
        self.assertAlmostEqual(calc(".5 + .25"), 0.75)

    def test_whitespace(self):
        self.assertEqual(calc("  8 / 2 + 1  "), 5)

    def test_division_by_zero(self):
        with self.assertRaises(ValueError):
            calc("1 / 0")

    def test_division_by_zero_expression(self):
        with self.assertRaises(ValueError):
            calc("5 / (2 - 2)")

    def test_invalid_characters(self):
        with self.assertRaises(ValueError):
            calc("2 + abc")

    def test_empty_expression(self):
        with self.assertRaises(ValueError):
            calc("")

    def test_unbalanced_parentheses(self):
        with self.assertRaises(ValueError):
            calc("(2 + 3")
        with self.assertRaises(ValueError):
            calc("2 + 3)")

    def test_malformed_number(self):
        with self.assertRaises(ValueError):
            calc("1.2.3")

    def test_trailing_operator(self):
        with self.assertRaises(ValueError):
            calc("2 +")


if __name__ == "__main__":
    unittest.main()
