# Example Problems for Opti-MCP

## 1. Production Planning (Linear Program)

**Problem**: A factory produces two products. Product A earns $3 profit, Product B earns $5 profit. 
- Product A takes 1 hour, max 4 hours available
- Product B takes 2 hours, max 12 hours available  
- Combined constraint: 3A + 2B ≤ 18

**Input**:
```json
{
  "objective": {
    "coefficients": [3, 5],
    "maximize": true
  },
  "constraints": [
    {"coefficients": [1, 0], "upper_bound": 4},
    {"coefficients": [0, 2], "upper_bound": 12},
    {"coefficients": [3, 2], "upper_bound": 18}
  ]
}
```

## 2. Worker Assignment (Integer Program)

**Problem**: Assign 3 workers to 3 tasks minimizing total cost.

**Input**:
```json
{
  "objective": {
    "coefficients": [90, 76, 75, 70, 85, 55, 65, 50, 58],
    "maximize": false
  },
  "constraints": [
    {"coefficients": [1, 1, 1, 0, 0, 0, 0, 0, 0], "lower_bound": 1, "upper_bound": 1},
    {"coefficients": [0, 0, 0, 1, 1, 1, 0, 0, 0], "lower_bound": 1, "upper_bound": 1},
    {"coefficients": [0, 0, 0, 0, 0, 0, 1, 1, 1], "lower_bound": 1, "upper_bound": 1},
    {"coefficients": [1, 0, 0, 1, 0, 0, 1, 0, 0], "lower_bound": 1, "upper_bound": 1},
    {"coefficients": [0, 1, 0, 0, 1, 0, 0, 1, 0], "lower_bound": 1, "upper_bound": 1},
    {"coefficients": [0, 0, 1, 0, 0, 1, 0, 0, 1], "lower_bound": 1, "upper_bound": 1}
  ],
  "variable_bounds": [[0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1]],
  "integer_variables": [0, 1, 2, 3, 4, 5, 6, 7, 8]
}
```

## 3. Knapsack Problem

**Problem**: Select items to maximize value within weight limit.

**Input**:
```json
{
  "values": [360, 83, 59, 130, 431, 67, 230, 52, 93, 125, 670, 892, 600, 38, 48, 147],
  "weights": [7, 0, 30, 22, 80, 94, 11, 81, 70, 64, 59, 18, 0, 36, 3, 8],
  "capacity": 850
}
```

## 4. Investment Portfolio (Mixed-Integer Program)

**Problem**: Allocate budget across investments, some requiring minimum amounts.

**Input**:
```json
{
  "objective": {
    "coefficients": [0.08, 0.12, 0.15, 0.10],
    "maximize": true
  },
  "constraints": [
    {"coefficients": [1, 1, 1, 1], "upper_bound": 100000},
    {"coefficients": [1, 0, 0, 0], "lower_bound": 10000},
    {"coefficients": [0, 1, 0, 0], "lower_bound": 15000},
    {"coefficients": [0, 0, 0, 1], "upper_bound": 30000}
  ],
  "variable_bounds": [[0, 100000], [0, 100000], [0, 100000], [0, 100000]],
  "integer_variables": []
}
```

## 5. Cutting Stock Problem

**Problem**: Minimize waste when cutting standard-length materials.

**Input**:
```json
{
  "objective": {
    "coefficients": [1, 1, 1, 1],
    "maximize": false
  },
  "constraints": [
    {"coefficients": [5, 4, 3, 0], "lower_bound": 20},
    {"coefficients": [0, 3, 4, 2], "lower_bound": 15},
    {"coefficients": [2, 0, 0, 5], "lower_bound": 10}
  ],
  "integer_variables": [0, 1, 2, 3]
}
```

## 6. Travelling Salesman (Simplified)

**Problem**: Visit all cities minimizing distance (4 cities example).

**Input**:
```json
{
  "objective": {
    "coefficients": [10, 15, 20, 15, 25, 30, 20, 30, 10, 25, 15, 35],
    "maximize": false
  },
  "constraints": [
    {"coefficients": [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], "lower_bound": 1, "upper_bound": 1},
    {"coefficients": [0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0], "lower_bound": 1, "upper_bound": 1},
    {"coefficients": [0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0], "lower_bound": 1, "upper_bound": 1},
    {"coefficients": [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1], "lower_bound": 1, "upper_bound": 1}
  ],
  "variable_bounds": [[0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1]],
  "integer_variables": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
}
```

## Testing

Use these examples to test the MCP server tools. Each can be passed to the appropriate solver tool.
