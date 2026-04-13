export = ErrorHandler;
/**
 * Hex Framework Error Handler
 * Professional error page rendering with multiple detail levels
 *
 * @usage
 * const errorHandler = new ErrorHandler(app);
 * errorHandler.register(); // Registers middleware
 */
declare class ErrorHandler {
    /**
     * Attach error handler to Express app
     * Usage: const handler = ErrorHandler.for(app);
     */
    static for(app: any, options?: {}): ErrorHandler;
    /**
     * Create error with status code
     */
    static createError(message: any, statusCode?: number, details?: {}): Error;
    /**
     * Create 404 error
     */
    static notFound(message?: string): Error;
    /**
     * Create 500 error
     */
    static serverError(message?: string): Error;
    /**
     * Create validation error (400)
     */
    static validationError(message: any, details?: {}): Error;
    /**
     * Create unauthorized error (401)
     */
    static unauthorized(message?: string): Error;
    /**
     * Create forbidden error (403)
     */
    static forbidden(message?: string): Error;
    constructor(app: any, options?: {});
    app: any;
    options: {
        viewsDir: string;
        debug: boolean;
        trackingPrefix: string;
        notifyAdmin: boolean;
    };
    errorCount: number;
    /**
     * Generate unique error tracking ID
     */
    generateTrackingId(): string;
    /**
     * Get normalized HTTP status text
     */
    getStatusText(code: any): any;
    /**
     * Extract relevant request context
     */
    getRequestContext(req: any): {
        method: any;
        path: any;
        ip: any;
        timestamp: string;
        headers: any;
        query: any;
        body: any;
        userAgent: any;
    };
    /**
     * Get client IP address (handles proxies)
     */
    getClientIp(req: any): any;
    /**
     * Remove sensitive headers
     */
    sanitizeHeaders(headers: any): any;
    /**
     * Remove sensitive data from body
     */
    sanitizeBody(body: any): any;
    /**
     * Parse error stack into readable lines
     */
    parseStackTrace(error: any): any;
    /**
     * Handle 404 errors
     */
    handle404(req: any, res: any): any;
    /**
     * Handle 500 errors
     */
    handle500(error: any, req: any, res: any): any;
    /**
     * Handle generic errors with custom status codes
     */
    handleGeneric(code: any, message: any, error: any, req: any, res: any): any;
    /**
     * Suggest routes based on requested path
     */
    suggestRoutes(requestedPath: any): string[];
    /**
     * Notify admin of error (placeholder)
     */
    notifyAdmin(error: any, context: any, trackingId: any): void;
    /**
     * Register all error handling middleware
     */
    register(): void;
}
//# sourceMappingURL=ErrorPageHandler.d.ts.map