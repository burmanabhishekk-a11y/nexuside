
import { Agent, AgentTask, AgentExecutionResult, AgentStatus, AgentRole, AgentCapability } from '../../../shared/types/agent.types';
import { AIEngine } from '../engine';
import { Tool, ToolRegistry } from './tools';
import { v4 as uuidv4 } from 'uuid';

export abstract class BaseAgent implements Agent {
  id: string;
  name: string;
  role: AgentRole;
  description: string;
  status: AgentStatus = 'idle';
  capabilities: AgentCapability[] = [];
  createdAt: Date = new Date();
  taskHistory: any[] = [];
  memory: any[] = [];
  
  // Configuration
  model: { id: string; provider: any };
  systemPrompt: string;
  tools: string[]; // Tool names
  maxTokens: number = 4096;
  temperature: number = 0.7;

  protected aiEngine: AIEngine;
  protected toolRegistry: ToolRegistry;

  constructor(
    config: {
      name: string;
      role: AgentRole;
      description: string;
      model?: { id: string; provider: any };
      systemPrompt: string;
      tools?: string[];
      capabilities?: AgentCapability[];
    },
    aiEngine: AIEngine,
    toolRegistry: ToolRegistry
  ) {
    this.id = uuidv4();
    this.name = config.name;
    this.role = config.role;
    this.description = config.description;
    this.systemPrompt = config.systemPrompt;
    this.model = config.model || { id: 'gpt-4', provider: 'openai' };
    this.tools = config.tools || [];
    this.capabilities = config.capabilities || [];
    this.aiEngine = aiEngine;
    this.toolRegistry = toolRegistry;
  }

  /**
   * Main execution loop for the agent (ReAct pattern)
   */
  async run(task: AgentTask): Promise<AgentExecutionResult> {
    this.status = 'working';
    const startTime = Date.now();
    const toolCalls: string[] = [];

    console.log(`[BaseAgent] Starting task: ${task.id} for agent: ${this.name}`);

    try {
      // 1. Prepare context and history
      let messages: any[] = [
        { role: 'system', content: this.buildSystemPrompt() },
        { role: 'user', content: this.buildTaskPrompt(task) }
      ];

      // 2. Loop for reasoning and tool execution
      const maxTurns = 10;
      let turn = 0;
      let finalResult = '';

      while (turn < maxTurns) {
        turn++;
        console.log(`[${this.name}] Turn ${turn}/${maxTurns}`);

        // Call AI
        const response = await this.callAI(messages);
        const content = response.content;
        
        messages.push({ role: 'assistant', content });

        // Check for tool calls
        const toolCall = this.parseToolCall(content);

        if (toolCall) {
          console.log(`[${this.name}] Found Action: ${toolCall.name} with input: ${JSON.stringify(toolCall.args)}`);
          toolCalls.push(toolCall.name);
          
          try {
            const tool = this.toolRegistry.get(toolCall.name);
            if (!tool) throw new Error(`Tool not found: ${toolCall.name}`);

            const result = await tool.execute(toolCall.args);
            const resultStr = typeof result === 'string' ? result : JSON.stringify(result, null, 2);

            console.log(`[${this.name}] Tool Output (${toolCall.name}) received: ${resultStr.substring(0, 100)}...`);

            messages.push({ 
              role: 'user', 
              content: `Observation: ${resultStr}\n\nThought: Based on the observation, what is my next step?` 
            });

          } catch (err: any) {
            console.error(`[${this.name}] Tool execution failed (${toolCall.name}):`, err.message);
            messages.push({ 
              role: 'user', 
              content: `Observation (Error): ${err.message}\n\nThought: The tool execution failed. How should I adjust?` 
            });
          }
        } else {
          // No tool call detected, check for final answer
          if (content.includes('Final Answer:')) {
            finalResult = content.split('Final Answer:')[1].trim();
            console.log(`[${this.name}] Final Answer provided.`);
            break;
          }
          
          // Fallback: If it's the last turn or we can't find a tool/final answer, use the content
          if (turn === maxTurns) {
            console.warn(`[${this.name}] Max turns reached. Using last response as final.`);
            finalResult = content;
          } else {
            // Encourage the agent to use the format if it didn't
            messages.push({
                role: 'user',
                content: 'Thought: I need to continue my reasoning or provide a Final Answer using the specified format.'
            });
          }
        }
      }

      this.status = 'idle';
      const duration = Date.now() - startTime;
      console.log(`[${this.name}] Task completed in ${duration}ms`);

      return {
        agentId: this.id,
        taskId: task.id,
        success: true,
        result: finalResult || 'No final result produced.',
        duration,
        toolCalls
      };

    } catch (error: any) {
      this.status = 'error';
      console.error(`[${this.name}] Agent execution error:`, error.message);
      return {
        agentId: this.id,
        taskId: task.id,
        success: false,
        error: error.message,
        duration: Date.now() - startTime,
        toolCalls
      };
    }
  }

  private async callAI(messages: any[]) {
      const provider = this.aiEngine.getProvider(this.model.provider);
      if (!provider) {
          throw new Error(`Provider not found: ${this.model.provider}`);
      }
      return await provider.complete({
          messages,
          model: this.model.id,
          temperature: this.temperature,
          maxTokens: this.maxTokens
      });
  }

  private parseToolCall(content: string): { name: string; args: any } | null {
      const actionMatch = content.match(/Action:\s*(\w+)/);
      const inputMatch = content.match(/Action Input:\s*(\{[\s\S]*?\})/);

      if (actionMatch && inputMatch) {
          try {
              // Try to find the JSON block if it's messy
              let jsonStr = inputMatch[1];
              return {
                  name: actionMatch[1],
                  args: JSON.parse(jsonStr)
              };
          } catch (e) {
              console.error('[BaseAgent] JSON parse error for Action Input:', e);
          }
      }
      return null;
  }

  protected buildSystemPrompt(): string {
    const toolDefs = this.tools.map(name => {
        const tool = this.toolRegistry.get(name);
        return tool ? `- ${tool.name}: ${tool.description}\n  Parameters: ${JSON.stringify(tool.schema)}` : '';
    }).join('\n');

    return `${this.systemPrompt}

You operate in a ReAct (Reasoning and Acting) loop. You must follow this format EXACTLY:

Thought: you should always think about what to do
Action: the action to take, should be one of [${this.tools.join(', ')}]
Action Input: the input to the action as a valid JSON object
Observation: the result of the action (this will be provided to you)
... (this Thought/Action/Action Input/Observation can repeat N times)
Thought: I now know the final answer
Final Answer: the final answer to the original input task

Available Tools:
${toolDefs}

Begin!`;
  }

  protected buildTaskPrompt(task: AgentTask): string {
    let prompt = `Task: ${task.input}\nDescription: ${task.description}`;
    
    if (task.context && Object.keys(task.context).length > 0) {
        prompt += `\nContext: ${JSON.stringify(task.context, null, 2)}`;
    }
    
    return prompt;
  }
}
