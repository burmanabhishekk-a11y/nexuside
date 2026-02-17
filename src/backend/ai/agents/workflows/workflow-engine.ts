
import { AgentManager } from '../agent-manager';
import { AgentTask } from '../../../../shared/types/agent.types';
import { v4 as uuidv4 } from 'uuid';

export type WorkflowType = 'sequential' | 'parallel' | 'hierarchical';

export interface WorkflowStep {
  id: string;
  name: string;
  agentName: string;
  instruction: string; // Dynamic instruction template
  dependsOn?: string[]; // IDs of steps that must complete before this one
  subSteps?: WorkflowStep[]; // For hierarchical: nested steps under this step
  parallel?: boolean; // For hierarchical: whether sub-steps run in parallel
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  type: WorkflowType;
  steps: WorkflowStep[];
  inputSchema?: Record<string, any>; // Expected input variables
}

export interface WorkflowExecution {
  id: string;
  workflowId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  results: Record<string, any>; // Map of stepId -> result
  currentStepId?: string;
  error?: string;
  createdAt: Date;
  completedAt?: Date;
}

export class WorkflowEngine {
  private agentManager: any;
  private executions: Map<string, WorkflowExecution> = new Map();

  constructor(agentManager: any) {
    this.agentManager = agentManager;
  }

  async startWorkflow(workflow: Workflow, input: Record<string, any>): Promise<WorkflowExecution> {
    const execution: WorkflowExecution = {
      id: uuidv4(),
      workflowId: workflow.id,
      status: 'running',
      results: {},
      createdAt: new Date(),
    };

    this.executions.set(execution.id, execution);

    // Run in background
    this.runWorkflow(workflow, execution, input).catch(err => {
      console.error(`[WorkflowEngine] Error in workflow ${workflow.id}:`, err);
      execution.status = 'failed';
      execution.error = err.message;
      execution.completedAt = new Date();
    });

    return execution;
  }

  private async runWorkflow(workflow: Workflow, execution: WorkflowExecution, input: Record<string, any>) {
    console.log(`[WorkflowEngine] Starting workflow: ${workflow.name}`);

    if (workflow.type === 'sequential') {
      await this.runSequential(workflow, execution, input);
    } else if (workflow.type === 'parallel') {
      await this.runParallel(workflow, execution, input);
    } else if (workflow.type === 'hierarchical') {
      await this.runHierarchical(workflow, execution, input);
    } else {
      throw new Error(`Unsupported workflow type: ${workflow.type}`);
    }

    if (execution.status !== 'failed') {
      execution.status = 'completed';
      execution.completedAt = new Date();
      console.log(`[WorkflowEngine] Workflow completed: ${workflow.name}`);
    }
  }

  private async runSequential(workflow: Workflow, execution: WorkflowExecution, input: Record<string, any>) {
    let context = { ...input };

    for (const step of workflow.steps) {
      console.log(`[WorkflowEngine] Running step: ${step.name} (${step.agentName})`);
      execution.currentStepId = step.id;

      // Interpolate instruction with context
      const instruction = this.interpolate(step.instruction, context);
      
      // Create and execute task
      const task = await this.agentManager.createTask(step.agentName, instruction, context);
      const result = await this.agentManager.executeTask(task.id);

      if (!result.success) {
        throw new Error(`Step ${step.name} failed: ${result.error}`);
      }

      // Store result
      execution.results[step.id] = result.result;
      
      // Update context for next steps
      context[step.id] = result.result;
      context['lastResult'] = result.result;
    }
  }

  private async runParallel(workflow: Workflow, execution: WorkflowExecution, input: Record<string, any>) {
    const promises = workflow.steps.map(async (step) => {
      console.log(`[WorkflowEngine] Running parallel step: ${step.name}`);
      const instruction = this.interpolate(step.instruction, input);
      const task = await this.agentManager.createTask(step.agentName, instruction, input);
      const result = await this.agentManager.executeTask(task.id);

      if (!result.success) {
        throw new Error(`Step ${step.name} failed: ${result.error}`);
      }

      execution.results[step.id] = result.result;
    });

    await Promise.all(promises);
  }

  /**
   * Hierarchical workflow execution
   * - Top-level steps run sequentially
   * - Each step can have sub-steps that run in parallel or sequential mode
   * - Results are aggregated at each level
   */
  private async runHierarchical(workflow: Workflow, execution: WorkflowExecution, input: Record<string, any>) {
    let context = { ...input };

    for (const step of workflow.steps) {
      console.log(`[WorkflowEngine] Running hierarchical step: ${step.name} (${step.agentName})`);
      execution.currentStepId = step.id;

      // Execute the main step first
      const instruction = this.interpolate(step.instruction, context);
      const task = await this.agentManager.createTask(step.agentName, instruction, context);
      const result = await this.agentManager.executeTask(task.id);

      if (!result.success) {
        throw new Error(`Step ${step.name} failed: ${result.error}`);
      }

      // Store main step result
      execution.results[step.id] = result.result;
      context[step.id] = result.result;
      context['lastResult'] = result.result;

      // Execute sub-steps if they exist
      if (step.subSteps && step.subSteps.length > 0) {
        const subResults = await this.runSubSteps(step, context);
        execution.results[`${step.id}_subSteps`] = subResults;
        context[`${step.id}_subResults`] = subResults;
      }
    }
  }

  /**
   * Execute sub-steps within a hierarchical step
   */
  private async runSubSteps(step: WorkflowStep, context: Record<string, any>): Promise<Record<string, any>> {
    const subSteps = step.subSteps || [];
    const results: Record<string, any> = {};

    if (step.parallel) {
      // Run sub-steps in parallel
      const promises = subSteps.map(async (subStep) => {
        console.log(`[WorkflowEngine] Running parallel sub-step: ${subStep.name}`);
        const instruction = this.interpolate(subStep.instruction, context);
        const task = await this.agentManager.createTask(subStep.agentName, instruction, context);
        const result = await this.agentManager.executeTask(task.id);

        if (!result.success) {
          throw new Error(`Sub-step ${subStep.name} failed: ${result.error}`);
        }

        results[subStep.id] = result.result;
        return result;
      });

      await Promise.all(promises);
    } else {
      // Run sub-steps sequentially
      for (const subStep of subSteps) {
        console.log(`[WorkflowEngine] Running sequential sub-step: ${subStep.name}`);
        const instruction = this.interpolate(subStep.instruction, context);
        const task = await this.agentManager.createTask(subStep.agentName, instruction, context);
        const result = await this.agentManager.executeTask(task.id);

        if (!result.success) {
          throw new Error(`Sub-step ${subStep.name} failed: ${result.error}`);
        }

        results[subStep.id] = result.result;
        // Update context with sub-step result for next sub-step
        context[subStep.id] = result.result;
      }
    }

    return results;
  }

  private interpolate(template: string, variables: Record<string, any>): string {
    return template.replace(/\{\{([^}]+)\}\}/g, (_, key) => {
      return variables[key.trim()] || `{{${key}}}`;
    });
  }

  getExecution(id: string): WorkflowExecution | undefined {
    return this.executions.get(id);
  }
}
