package kz.bolashaq.authservice.aop;

import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;

@Aspect
@Component
@Slf4j
public class LoggingAspect {

    @Around("execution(* kz.bolashaq.authservice.service.*.*(..))")
    public Object logExecutionTime(ProceedingJoinPoint joinPoint) throws Throwable {
        long start = System.currentTimeMillis();

        Object proceed = joinPoint.proceed();

        long executionTime = System.currentTimeMillis() - start;

        if (executionTime > 500) {
            log.warn("[AOP] Метод {} выполнился медленно: {} мс",
                    joinPoint.getSignature().getName(), executionTime);
        } else {
            log.info("[AOP] Метод {} выполнился за: {} мс",
                    joinPoint.getSignature().getName(), executionTime);
        }

        return proceed;
    }
}