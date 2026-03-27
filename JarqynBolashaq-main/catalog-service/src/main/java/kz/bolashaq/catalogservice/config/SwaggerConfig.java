package kz.bolashaq.catalogservice.config;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.info.Info;
import org.springframework.context.annotation.Configuration;

@Configuration
@OpenAPIDefinition(
        info = @Info(
                title = "Catalog Service API",
                version = "1.0",
                description = "Микросервис каталога грантов, вузов и программ системы Болашак"
        )
)
public class SwaggerConfig {
}
