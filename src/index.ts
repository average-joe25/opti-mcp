#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { PythonShell } from "python-shell";
import { promisify } from "util";
import { exec } from "child_process";

const execAsync = promisify(exec);

// Define available tools
const TOOLS: Tool[] = [
  {
    name: "solve_linear_program",
    description: "Solve a linear programming problem using Google OR-Tools. Maximizes or minimizes a linear objective function subject to linear constraints.",
    inputSchema: {
      type: "object",
      properties: {
        objective: {
          type: "object",
          description: "Linear objective function coefficients",
          properties: {
            coefficients: {
              type: "array",
              items: { type: "number" },
              description: "Coefficients for each variable in the objective function"
            },
            maximize: {
              type: "boolean",
              description: "Whether to maximize (true) or minimize (false) the objective",
              default: true
            }
          },
          required: ["coefficients"]
        },
        constraints: {
          type: "array",
          description: "List of linear constraints",
          items: {
            type: "object",
            properties: {
              coefficients: {
                type: "array",
                items: { type: "number" },
                description: "Coefficients for this constraint"
              },
              lower_bound: {
                type: "number",
                description: "Lower bound for the constraint (use -Infinity for none)"
              },
              upper_bound: {
                type: "number",
                description: "Upper bound for the constraint (use Infinity for none)"
              }
            },
            required: ["coefficients"]
          }
        },
        variable_bounds: {
          type: "array",
          description: "Bounds for each variable [lower, upper]. Defaults to [0, Infinity]",
          items: {
            type: "array",
            items: { type: "number" },
            minItems: 2,
            maxItems: 2
          }
        }
      },
      required: ["objective", "constraints"]
    }
  },
  {
    name: "solve_integer_program",
    description: "Solve an integer programming (IP) or mixed-integer programming (MIP) problem using Google OR-Tools. Variables can be constrained to integer values.",
    inputSchema: {
      type: "object",
      properties: {
        objective: {
          type: "object",
          description: "Linear objective function coefficients",
          properties: {
            coefficients: {
              type: "array",
              items: { type: "number" },
              description: "Coefficients for each variable in the objective function"
            },
            maximize: {
              type: "boolean",
              description: "Whether to maximize (true) or minimize (false) the objective",
              default: true
            }
          },
          required: ["coefficients"]
        },
        constraints: {
          type: "array",
          description: "List of linear constraints",
          items: {
            type: "object",
            properties: {
              coefficients: {
                type: "array",
                items: { type: "number" },
                description: "Coefficients for this constraint"
              },
              lower_bound: {
                type: "number",
                description: "Lower bound for the constraint"
              },
              upper_bound: {
                type: "number",
                description: "Upper bound for the constraint"
              }
            },
            required: ["coefficients"]
          }
        },
        variable_bounds: {
          type: "array",
          description: "Bounds for each variable [lower, upper]. Defaults to [0, Infinity]",
          items: {
            type: "array",
            items: { type: "number" },
            minItems: 2,
            maxItems: 2
          }
        },
        integer_variables: {
          type: "array",
          description: "Indices of variables that must be integers (0-indexed). If omitted, all variables are integers.",
          items: { type: "number" }
        }
      },
      required: ["objective", "constraints"]
    }
  },
  {
    name: "solve_knapsack",
    description: "Solve the classic 0/1 knapsack problem: maximize value subject to weight capacity constraint.",
    inputSchema: {
      type: "object",
      properties: {
        values: {
          type: "array",
          items: { type: "number" },
          description: "Value of each item"
        },
        weights: {
          type: "array",
          items: { type: "number" },
          description: "Weight of each item"
        },
        capacity: {
          type: "number",
          description: "Maximum weight capacity of the knapsack"
        }
      },
      required: ["values", "weights", "capacity"]
    }
  }
];

class OptiMCPServer {
  private server: Server;

  constructor() {
    this.server = new Server(
      {
        name: "opti-mcp",
        version: "1.0.0",
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupHandlers();
  }

  private setupHandlers(): void {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: TOOLS,
    }));

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case "solve_linear_program":
            return await this.solveLinearProgram(args);
          case "solve_integer_program":
            return await this.solveIntegerProgram(args);
          case "solve_knapsack":
            return await this.solveKnapsack(args);
          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return {
          content: [
            {
              type: "text",
              text: `Error: ${errorMessage}`,
            },
          ],
          isError: true,
        };
      }
    });
  }

  private async solveLinearProgram(args: any): Promise<any> {
    const pythonScript = `
import json
import sys
from ortools.linear_solver import pywraplp

def solve_lp():
    # Parse input
    data = json.loads('''${JSON.stringify(args).replace(/'/g, "\\'")}''')
    
    # Create solver
    solver = pywraplp.Solver.CreateSolver('GLOP')
    if not solver:
        return {'error': 'Could not create solver'}
    
    # Create variables
    num_vars = len(data['objective']['coefficients'])
    infinity = solver.infinity()
    
    variables = []
    variable_bounds = data.get('variable_bounds', [[0, infinity]] * num_vars)
    
    for i in range(num_vars):
        lb = variable_bounds[i][0] if i < len(variable_bounds) else 0
        ub = variable_bounds[i][1] if i < len(variable_bounds) else infinity
        if ub == 'Infinity' or ub == float('inf'):
            ub = infinity
        if lb == '-Infinity' or lb == float('-inf'):
            lb = -infinity
        variables.append(solver.NumVar(lb, ub, f'x{i}'))
    
    # Add constraints
    for idx, constraint in enumerate(data['constraints']):
        coeffs = constraint['coefficients']
        lb = constraint.get('lower_bound', -infinity)
        ub = constraint.get('upper_bound', infinity)
        
        if lb == '-Infinity' or lb == float('-inf'):
            lb = -infinity
        if ub == 'Infinity' or ub == float('inf'):
            ub = infinity
            
        ct = solver.Constraint(lb, ub)
        for i, coeff in enumerate(coeffs):
            ct.SetCoefficient(variables[i], coeff)
    
    # Set objective
    objective = solver.Objective()
    for i, coeff in enumerate(data['objective']['coefficients']):
        objective.SetCoefficient(variables[i], coeff)
    
    if data['objective'].get('maximize', True):
        objective.SetMaximization()
    else:
        objective.SetMinimization()
    
    # Solve
    status = solver.Solve()
    
    result = {
        'status': 'OPTIMAL' if status == pywraplp.Solver.OPTIMAL else 'INFEASIBLE' if status == pywraplp.Solver.INFEASIBLE else 'UNBOUNDED' if status == pywraplp.Solver.UNBOUNDED else 'UNKNOWN',
        'objective_value': solver.Objective().Value() if status == pywraplp.Solver.OPTIMAL else None,
        'solution': [var.solution_value() for var in variables] if status == pywraplp.Solver.OPTIMAL else None,
        'solve_time_ms': solver.wall_time()
    }
    
    print(json.dumps(result))

solve_lp()
`;

    const result = await this.runPythonScript(pythonScript);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }

  private async solveIntegerProgram(args: any): Promise<any> {
    const pythonScript = `
import json
import sys
from ortools.linear_solver import pywraplp

def solve_ip():
    # Parse input
    data = json.loads('''${JSON.stringify(args).replace(/'/g, "\\'")}''')
    
    # Create solver
    solver = pywraplp.Solver.CreateSolver('SCIP')
    if not solver:
        return {'error': 'Could not create solver'}
    
    # Create variables
    num_vars = len(data['objective']['coefficients'])
    infinity = solver.infinity()
    
    variables = []
    variable_bounds = data.get('variable_bounds', [[0, infinity]] * num_vars)
    integer_vars = data.get('integer_variables', list(range(num_vars)))
    
    for i in range(num_vars):
        lb = variable_bounds[i][0] if i < len(variable_bounds) else 0
        ub = variable_bounds[i][1] if i < len(variable_bounds) else infinity
        if ub == 'Infinity' or ub == float('inf'):
            ub = infinity
        if lb == '-Infinity' or lb == float('-inf'):
            lb = -infinity
            
        if i in integer_vars:
            variables.append(solver.IntVar(lb, ub, f'x{i}'))
        else:
            variables.append(solver.NumVar(lb, ub, f'x{i}'))
    
    # Add constraints
    for idx, constraint in enumerate(data['constraints']):
        coeffs = constraint['coefficients']
        lb = constraint.get('lower_bound', -infinity)
        ub = constraint.get('upper_bound', infinity)
        
        if lb == '-Infinity' or lb == float('-inf'):
            lb = -infinity
        if ub == 'Infinity' or ub == float('inf'):
            ub = infinity
            
        ct = solver.Constraint(lb, ub)
        for i, coeff in enumerate(coeffs):
            ct.SetCoefficient(variables[i], coeff)
    
    # Set objective
    objective = solver.Objective()
    for i, coeff in enumerate(data['objective']['coefficients']):
        objective.SetCoefficient(variables[i], coeff)
    
    if data['objective'].get('maximize', True):
        objective.SetMaximization()
    else:
        objective.SetMinimization()
    
    # Solve
    status = solver.Solve()
    
    result = {
        'status': 'OPTIMAL' if status == pywraplp.Solver.OPTIMAL else 'INFEASIBLE' if status == pywraplp.Solver.INFEASIBLE else 'UNBOUNDED' if status == pywraplp.Solver.UNBOUNDED else 'UNKNOWN',
        'objective_value': solver.Objective().Value() if status == pywraplp.Solver.OPTIMAL else None,
        'solution': [var.solution_value() for var in variables] if status == pywraplp.Solver.OPTIMAL else None,
        'solve_time_ms': solver.wall_time()
    }
    
    print(json.dumps(result))

solve_ip()
`;

    const result = await this.runPythonScript(pythonScript);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }

  private async solveKnapsack(args: any): Promise<any> {
    const pythonScript = `
import json
from ortools.algorithms.python import knapsack_solver

def solve_knapsack():
    # Parse input
    data = json.loads('''${JSON.stringify(args).replace(/'/g, "\\'")}''')
    
    values = data['values']
    weights = [data['weights']]
    capacities = [data['capacity']]
    
    # Create solver
    solver = knapsack_solver.KnapsackSolver(
        knapsack_solver.SolverType.KNAPSACK_MULTIDIMENSION_BRANCH_AND_BOUND_SOLVER,
        'KnapsackExample'
    )
    
    solver.init(values, weights, capacities)
    computed_value = solver.solve()
    
    # Get selected items
    packed_items = []
    packed_weights = 0
    for i in range(len(values)):
        if solver.best_solution_contains(i):
            packed_items.append(i)
            packed_weights += data['weights'][i]
    
    result = {
        'status': 'OPTIMAL',
        'total_value': computed_value,
        'total_weight': packed_weights,
        'selected_items': packed_items,
        'capacity': data['capacity']
    }
    
    print(json.dumps(result))

solve_knapsack()
`;

    const result = await this.runPythonScript(pythonScript);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }

  private async runPythonScript(script: string): Promise<any> {
    try {
      const { stdout } = await execAsync(`python3 -c ${JSON.stringify(script)}`);
      return JSON.parse(stdout.trim());
    } catch (error) {
      throw new Error(`Python execution failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async run(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error("Opti-MCP Server running on stdio");
  }
}

const server = new OptiMCPServer();
server.run().catch(console.error);
